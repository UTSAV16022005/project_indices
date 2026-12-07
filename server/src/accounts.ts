import express from "express";
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { MongoClient, MongoServerError, ObjectId } from "mongodb";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { markets } from "./markets.config.js";

import {destinations,formats,timezones,type Preferences} from "../../shared/preferences.js";
type User = { email: string; salt: string; verifier: string; saved: string[]; preferences?:Partial<Preferences> };
type Session = { _id: string; userId: ObjectId; expiresAt: Date };
const lifetime = 7 * 24 * 60 * 60 * 1000;
const marketIds = new Set(markets.map(m => m.id));
const secure = process.env.NODE_ENV === "production";
const cookieName = secure ? "__Host-wmg_session" : "wmg_session";
const cookieOptions = { httpOnly: true, secure, sameSite: "lax", path: "/" } as const;
let client: MongoClient | undefined;
async function connect() {
  const mongo = new MongoClient(process.env.MONGODB_URI!, { serverSelectionTimeoutMS: 5000, maxPoolSize: 10 });
  try {
    await mongo.connect();
    const db = mongo.db(process.env.MONGODB_DB || "world_markets");
    const users = db.collection<User>("users"), sessions = db.collection<Session>("sessions");
    await Promise.all([users.createIndex({ email: 1 }, { unique: true }), sessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 })]);
    client = mongo;
    return { users, sessions };
  } catch (error) {
    await mongo.close();
    throw error;
  }
}
let connecting: ReturnType<typeof connect> | undefined;
function database() {
  connecting ??= connect().catch(error => { connecting = undefined; throw error; });
  return connecting;
}
export async function closeAccounts() { await client?.close(); }

function derive(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => scrypt(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 },
    (error, key) => error ? reject(error) : resolve(key)));
}
const digest = (token: string) => createHash("sha256").update(token).digest("hex");
function sessionId(req: express.Request) {
  const token = (req.headers.cookie || "").split(";").map(part => part.trim()).find(part => part.startsWith(cookieName + "="))?.slice(cookieName.length + 1);
  return token && /^[a-f0-9]{64}$/.test(token) ? digest(token) : undefined;
}
async function identify(req: express.Request) {
  const id = sessionId(req);
  if (!id) return null;
  const db = await database();
  return db.sessions.findOne({ _id: id, expiresAt: { $gt: new Date() } });
}
const profile = (user: User) => ({ email: user.email, saved: user.saved, ...(user.preferences && {preferences:user.preferences}) });
export const accounts = express.Router();
accounts.use((req, res, next) => {
  if (!process.env.MONGODB_URI) {
    if (req.method === "GET" && req.path === "/session") res.json({ enabled: false, user: null });
    else res.status(503).json({ error: "Accounts are unavailable on this server." });
    return;
  }
  // A cross-site HTML form cannot send this header. Cross-origin submissions are rejected as well.
  if (req.method !== "GET" && (req.get("X-WMG-Request") !== "account" || req.get("Sec-Fetch-Site") === "cross-site")) {
    res.status(403).json({ error: "Open this page again and retry." }); return;
  }
  next();
});
accounts.use(express.json({ limit: "4kb" }));
accounts.get("/session", async (req, res) => {
  const session = await identify(req);
  const user = session ? await (await database()).users.findOne({ _id: session.userId }) : null;
  res.json({ enabled: true, user: user ? profile(user) : null });
});
const credentials = z.object({ email: z.string().trim().email().max(254).toLowerCase(), password: z.string().min(1).max(128) });
accounts.post(["/login", "/register"], rateLimit({
  windowMs: 15 * 60000, limit: 20, standardHeaders: "draft-8", legacyHeaders: false,
  message: { error: "Too many attempts. Try again in 15 minutes." },
}), async (req, res) => {
  const input = credentials.safeParse(req.body);
  const registering = req.path === "/register";
  if (!input.success || (registering && input.data.password.length < 12)) {
    res.status(400).json({ error: registering ? "Enter a valid email and a password between 12 and 128 characters." : "Enter your email and password." }); return;
  }
  const { email, password } = input.data;
  const db = await database();
  let user;
  if (registering) {
    const salt = randomBytes(16).toString("hex");
    const record: User = { email, salt, verifier: (await derive(password, salt)).toString("hex"), saved: [] };
    try {
      const { insertedId } = await db.users.insertOne(record);
      user = { ...record, _id: insertedId };
    } catch (error) {
      if (!(error instanceof MongoServerError && error.code === 11000)) throw error;
      res.status(409).json({ error: "Unable to create this account. Try signing in." }); return;
    }
  } else {
    user = await db.users.findOne({ email });
    const candidate = await derive(password, user?.salt ?? "59d43effb930782b28c0260e9de79f3f");
    if (!user || !timingSafeEqual(candidate, Buffer.from(user.verifier, "hex"))) {
      res.status(401).json({ error: "Email or password is incorrect." }); return;
    }
  }
  const token = randomBytes(32).toString("hex");
  const previous = sessionId(req);
  if (previous) await db.sessions.deleteOne({ _id: previous });
  await db.sessions.insertOne({ _id: digest(token), userId: user._id, expiresAt: new Date(Date.now() + lifetime) });
  res.cookie(cookieName, token, { ...cookieOptions, maxAge: lifetime }).status(registering ? 201 : 200).json({ user: profile(user) });
});
accounts.post("/logout", async (req, res) => {
  const id = sessionId(req);
  if (id) await (await database()).sessions.deleteOne({ _id: id });
  res.clearCookie(cookieName, cookieOptions).sendStatus(204);
});
const preferencePatch=z.object({light:z.boolean(),accessible:z.boolean(),timezone:z.enum(timezones),numberFormat:z.enum(formats),landing:z.enum(destinations)}).partial().strict();
accounts.put("/preferences",async(req,res)=>{
  const session=await identify(req);
  if(!session){res.status(401).json({error:"Sign in to sync settings."});return;}
  const patch=preferencePatch.safeParse(req.body);
  if(!patch.success||!Object.keys(patch.data).length){res.status(400).json({error:"Invalid settings."});return;}
  const fields=Object.fromEntries(Object.entries(patch.data).map(([k,v])=>["preferences."+k,v]));
  await (await database()).users.updateOne({_id:session.userId},{$set:fields});
  res.sendStatus(204);
});
accounts.put("/saved/:market", async (req, res) => {
  const session = await identify(req);
  if (!session) { res.status(401).json({ error: "Sign in to save markets." }); return; }
  if (!marketIds.has(req.params.market) || typeof req.body?.saved !== "boolean") {
    res.status(400).json({ error: "Choose a market from the directory." }); return;
  }
  const user = await (await database()).users.findOneAndUpdate({ _id: session.userId },
    req.body.saved ? { $addToSet: { saved: req.params.market } } : { $pull: { saved: req.params.market } },
    { returnDocument: "after" });
  if (!user) { res.status(401).json({ error: "Sign in again." }); return; }
  res.json({ user: profile(user) });
});
const handleError: express.ErrorRequestHandler = (error, _req, res, _next) => {
  if (error?.type === "entity.parse.failed" || error?.type === "entity.too.large") {
    res.status(400).json({ error: "Invalid account request." }); return;
  }
  // Driver error text may contain the connection URI.
  res.status(503).json({ error: "Accounts are temporarily unavailable. Please try again later." });
};
accounts.use(handleError);
