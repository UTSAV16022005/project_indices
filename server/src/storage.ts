import { createRequire } from "node:module";
import { readFileSync, mkdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { z } from "zod";
import type Better from "better-sqlite3";
import { root, demo } from "./env.js";
import { pointSchema, quoteSchema, type Observation } from "./providers.js";
import type { MarketConfig, Point, Quote } from "../../shared/types.js";
const require = createRequire(import.meta.url);
const dbPath = demo
  ? ":memory:"
  : resolve(root, process.env.SQLITE_PATH || "server/data/markets.sqlite");
if (!demo) mkdirSync(dirname(dbPath), { recursive: true });
function open() {
  try {
    const Database = require("better-sqlite3") as typeof Better;
    return new Database(dbPath);
  } catch {
    const { DatabaseSync } = require("node:sqlite");
    return new DatabaseSync(dbPath) as Better.Database;
  }
}
const db = open();
db.exec(
  "PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS quotes(id TEXT PRIMARY KEY, value TEXT NOT NULL); CREATE TABLE IF NOT EXISTS history(id TEXT NOT NULL, day TEXT NOT NULL, value TEXT NOT NULL, PRIMARY KEY(id,day));",
);
const putQuote = db.prepare("INSERT OR REPLACE INTO quotes VALUES(?,?)"),
  putHistory = db.prepare("INSERT OR REPLACE INTO history VALUES(?,?,?)");
const findHistory = db.prepare(
  "SELECT value FROM history WHERE id=? AND day=?",
);
export const cache = new Map<string, Quote>();
for (const r of db.prepare("SELECT id,value FROM quotes").all() as {
  id: string;
  value: string;
}[]) {
  const q = quoteSchema.safeParse(JSON.parse(r.value));
  if (q.success) cache.set(r.id, q.data);
}
export function history(id: string, date: string): Point[] {
  const row = findHistory.get(id, date) as { value: string } | undefined;
  return row ? JSON.parse(row.value) : [];
}
export function persist(id: string, o: Observation) {
  const old = cache.get(id);
  if (old && Date.parse(o.quote.asOf) < Date.parse(old.asOf)) return;
  const byTime = new Map(history(id, o.quote.sessionDate).map((p) => [p.t, p]));
  for (const p of o.points) byTime.set(p.t, p);
  const points = [...byTime.values()].sort((a, b) => a.t - b.t).slice(-1800);
  db.exec("BEGIN IMMEDIATE");
  try {
    putQuote.run(id, JSON.stringify(o.quote));
    putHistory.run(id, o.quote.sessionDate, JSON.stringify(points));
    db.prepare(
      "DELETE FROM history WHERE id=? AND day NOT IN (SELECT day FROM history WHERE id=? ORDER BY day DESC LIMIT 7)",
    ).run(id, id);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
  cache.set(id, o.quote);
}
export function seed(markets: MarketConfig[]) {
  if (demo) return;
  const data = z
    .array(
      z.object({
        symbol: z.string(),
        quote: quoteSchema,
        points: z.array(pointSchema),
      }),
    )
    .parse(
      JSON.parse(
        readFileSync(resolve(root, "server/data/bootstrap.json"), "utf8"),
      ),
    );
  for (const row of data) {
    const m = markets.find((m) => m.symbol === row.symbol);
    if (m && !cache.has(m.id)) persist(m.id, row);
  }
}
export const closeDb = () => db.close();
