import { demo, root } from "./env.js";
import express from "express";
import { majorIndices, type TickerTrends } from "../../shared/ticker.js";
import compression from "compression";
import helmet from "helmet";
import cors from "cors";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import { log, providerSuccess, providerFailure, providerHealth } from "./provider-health.js";
import { DateTime } from "luxon";
import { resolve } from "node:path";
import { existsSync } from "node:fs";
import type {
  Market,
  MarketConfig,
  Quote,
  Snapshot,
} from "../../shared/types.js";
import { markets } from "./markets.config.js";
import { expectedSession, hours } from "./hours.js";
import { cache, history, persist, seed, closeDb, periodReturns, dailyBars, weeklyCloses } from "./storage.js";
import {
  batchQuotes,
  providersFor,
  type Observation,
} from "./providers.js";
import { demoQuote } from "./demo.js";

const app = express(),
  clients = new Set<express.Response>();
const dist = resolve(root, "client/dist");
const built = existsSync(resolve(dist, "index.html"));
function connectionLimit(name: string, fallback: number) {
  const raw = process.env[name];
  if (raw === undefined) return fallback;
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < 1) throw Error(name + " must be a positive integer");
  return value;
}
const maxClients = connectionLimit("MAX_SSE_CLIENTS", 1000);
const maxPerIp = connectionLimit("MAX_SSE_PER_IP", 10);
const connectionsByIp = new Map<string, number>();
const checked = new Map<string, string>(),
  issues = new Map<string, string>(),
  retry = new Map<string, number>(),
  due = new Map<string, number>();
const providerState = new Map<string, { state: string; checked: number }>(),
  wasLive = new Map<string, boolean>();
let stopping = false,
  polling = false;
seed(markets);
const providers = new Map(markets.map(m => [m.id, providersFor(m)]));
const providerNames = new Set(["Yahoo batch", ...Array.from(providers.values()).flat().map(p => p.name)]);
function enabled(m: MarketConfig) {
  return demo ? Boolean(expectedSession(m, DateTime.utc())) : !!providers.get(m.id)?.length;
}
if (demo) for (const m of markets.filter(enabled)) persist(m.id, demoQuote(m));
function outdated(m: MarketConfig, q: Quote, now: DateTime, live: boolean) {
  const expected = expectedSession(m, q.frequency === "eod" ? now.minus({ days: 1 }) : now.minus({ minutes: 25 }));
  if (!expected) return +now - Date.parse(q.asOf) > 7 * 86400000;
  return (
    Boolean(expected && q.sessionDate < expected) ||
    (q.frequency !== "eod" && live &&
      q.sessionDate === now.setZone(m.timezone).toISODate() &&
      +now - Date.parse(q.asOf) > 35 * 60000)
  );
}
function market(m: MarketConfig, now = DateTime.utc()): Market {
  const reported = providerState.get(m.id);
  const schedule = hours(
    m,
    now,
    reported && Date.now() - reported.checked < 90000
      ? reported.state
      : undefined,
  );
  const q = cache.get(m.id) || null;
  const stale = q && outdated(m, q, now, schedule.status === "LIVE");
  return {
    ...m,
    ...schedule,
    quality: !q ? undefined : stale ? "Stale" : demo || q.source.toLowerCase().includes("indicative") ? "Indicative"
      : q.frequency === "eod" ? "Closing price" : q.delayed || schedule.status !== "LIVE" ? "Delayed" : "Live",
    feedAvailable: enabled(m),
    quote: q,
    lastChecked: checked.get(m.id) || null,
    feedIssue:
      issues.get(m.id) ||
      (stale ? "Provider has not published a recent quote" : null),
  };
}
const snapshot = (): Snapshot => ({
  markets: markets.map((m) => market(m)),
  demo,
  serverTime: new Date().toISOString(),
});
function event(name: string, data: unknown) {
  return "event: " + name + "\ndata: " + JSON.stringify(data) + "\n\n";
}
function writeEvent(res: express.Response, frame: string) {
  res.write(frame);
  if (res.writableLength > 1024 * 1024) res.end();
}
function broadcast(name: string, data: unknown) {
  if (!clients.size) return;
  const frame = event(name, data);
  for (const c of clients) writeEvent(c, frame);
}
const hashes = new Map<string, string>();
function pushChanges(updated: MarketConfig[] = markets) {
  if (!clients.size) return;
  const changes = [];
  for (const cfg of updated) {
    const m = market(cfg);
    const fields = {
      id: m.id,
      status: m.status,
      nextOpen: m.nextOpen,
      nextClose: m.nextClose,
      timeline: m.timeline,
      quote: m.quote,
      feedIssue: m.feedIssue,
      quality: m.quality,
    };
    const hash = JSON.stringify(fields);
    if (hashes.get(m.id) !== hash) {
      hashes.set(m.id, hash);
      changes.push({ ...fields, lastChecked: m.lastChecked });
    }
  }
  if (changes.length) broadcast("changes", { markets: changes });
}
async function read(m: MarketConfig, batched: Observation | undefined): Promise<Observation> {
  if (demo) return demoQuote(m);
  const prev = cache.get(m.id);
  const now = DateTime.utc(),
    live = hours(m, now).status === "LIVE";
  let newest = batched;
  if (
    batched &&
    !outdated(m, batched.quote, now, live) &&
    prev?.sessionDate === batched.quote.sessionDate &&
    history(m.id, prev.sessionDate).length > 1 && checked.has(m.id) &&
    !m.restrictToSessions
  )
    return batched;
  for (const provider of providers.get(m.id) ?? []) {
    try {
      const obs = await provider.read(m);
      providerSuccess(provider.name);
      const candidate = {
        ...obs,
        marketState: batched?.marketState ?? obs.marketState,
      };
      if (
        !newest ||
        Date.parse(candidate.quote.asOf) >= Date.parse(newest.quote.asOf)
      )
        newest = candidate;
      if (!outdated(m, newest.quote, now, live)) {
        return newest === batched && obs.closes ? { ...newest, closes: obs.closes } : newest;
      }
    } catch (error) {
      providerFailure(provider.name, m.id, error);
    }
  }
  if (newest) return newest;
  throw Error("Price feed unavailable");
}
async function poll() {
  if (polling || stopping) return;
  polling = true;
  try {
    const now = DateTime.utc();
    const batch = markets.filter((m) => {
      if (!enabled(m)) return false;
      const live = hours(m, now).status === "LIVE",
        transition = wasLive.has(m.id) && live !== wasLive.get(m.id);
      wasLive.set(m.id, live);
      return transition || Date.now() >= (due.get(m.id) || 0);
    });
    if (!batch.length) return;
    const values = demo
      ? new Map<string, Observation>()
      : await batchQuotes(batch.filter(m => m.symbol));
    let failed = 0;
    for (let i = 0; i < batch.length && !stopping; i += 4) {
      await Promise.all(
        batch.slice(i, i + 4).map(async (m) => {
          const normal = hours(m).status === "LIVE" ? 25000 : 3600000;
          try {
            const obs = await read(m, values.get(m.id));
            if (stopping) return;
            const prior = cache.get(m.id);
            if (
              !prior ||
              prior.asOf !== obs.quote.asOf ||
              prior.level !== obs.quote.level ||
              prior.previousClose !== obs.quote.previousClose ||
              obs.closes?.length ||
              obs.points.length > 1
            )
              persist(m.id, obs);
            const state = "marketState" in obs ? obs.marketState : undefined;
            if (typeof state === "string")
              providerState.set(m.id, { state, checked: Date.now() });
            checked.set(m.id, new Date().toISOString());
            issues.delete(m.id);
            retry.delete(m.id);
            due.set(m.id, Date.now() + (obs.quote.frequency === "eod" ? 3600000 : normal));
            // Recheck delayed closing prints until a post-close observation is available.
            const localNow = DateTime.now().setZone(m.timezone);
            if (
              normal > 25000 &&
              prior &&
              expectedSession(m, localNow) === localNow.toISODate() &&
              Date.now() - Date.parse(obs.quote.asOf) < 45 * 60000
            )
              due.set(m.id, Date.now() + 60000);
          } catch {
            failed++;
            const n = (retry.get(m.id) || 0) + 1;
            retry.set(m.id, n);
            issues.set(m.id, "Price feed unavailable");
            due.set(
              m.id,
              Date.now() + Math.min(3600000, 15000 * 2 ** Math.min(8, n)),
            );
          }
        }),
      );
      if (!stopping) pushChanges(batch.slice(i, i + 4));
    }
    log.info({ event: "poll", markets: batch.length, failed, demo });
  } finally {
    polling = false;
  }
}
// Trust only the immediate hop for the single-proxy shorthand.
const proxy = process.env.TRUST_PROXY?.trim();
const trustProxy = !proxy || proxy === "false" ? false
  : proxy === "true" ? 1
  : /^\d+$/.test(proxy) ? Number(proxy)
  : proxy.split(",").map(address => address.trim());
app.set("trust proxy", trustProxy);
app.disable("x-powered-by");
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        "script-src": ["'self'"],
        "style-src": ["'self'", "'unsafe-inline'"],
        "img-src": ["'self'", "data:", "blob:"],
        "connect-src": ["'self'"],
        "upgrade-insecure-requests": null,
      },
    },
  }),
);
app.use(
  cors({
    origin: process.env.CORS_ORIGIN?.split(",") ?? [
      "http://localhost:5173",
      "http://127.0.0.1:5173",
    ],
  }),
);
app.use(compression({
  filter: (req, res) => req.path !== "/api/events" && compression.filter(req, res),
}));
// Probe the process and entry page without using the public API quota.
app.get("/healthz", (_, res) => {
  const ready = !stopping && (built || process.env.NODE_ENV !== "production");
  res.set("Cache-Control", "no-store").status(ready ? 200 : 503).json({ ready });
});
app.use(
  "/api",
  (_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  },
  rateLimit({
    windowMs: 60000,
    limit: 240,
    standardHeaders: "draft-8",
    legacyHeaders: false,
  }),
);

app.get("/api/markets", (_, res) => res.json(snapshot()));
// Share a compact sample of existing session observations across all visitors.
// No extra provider requests, and no interpolated prices for markets without bars.
let ribbon: { at: number; trends: TickerTrends } | undefined;
app.get("/api/ticker-trends", (_, res) => {
  if (!ribbon || Date.now() - ribbon.at >= 30000) {
    const trends: TickerTrends = {};
    for (const id of majorIndices) {
      const quote = cache.get(id);
      if (!quote || quote.frequency === "eod") continue;
      const points = history(id, quote.sessionDate);
      const n = Math.min(56, points.length);
      if (n < 2) continue;
      const levels = Array.from({length:n}, (_, i) => points[Math.round(i*(points.length-1)/(n-1))].v);
      trends[id] = { sessionDate: quote.sessionDate, levels };
    }
    ribbon = { at: Date.now(), trends };
  }
  res.set("Cache-Control", "public, max-age=30").json(ribbon.trends);
});
app.get("/api/weekly-closes", (_, res) => res.set("Cache-Control", "public, max-age=60").json(weeklyCloses()));
app.get("/api/returns", (_, res) => res.json(periodReturns()));
app.get("/api/markets/:id/history", (req,res)=>{
  const m=markets.find(m=>m.id===req.params.id);
  if(!m){res.status(404).json({error:"Unknown market"});return;}
  const end=DateTime.now().setZone(m.timezone);
  const starts={"1M":end.minus({months:1}),"6M":end.minus({months:6}),YTD:end.startOf("year"),"1Y":end.minus({years:1})};
  const range=req.query.range??"1M";
  if(typeof range!=="string" || !Object.hasOwn(starts,range)){res.status(400).json({error:"Choose 1M, 6M, YTD or 1Y"});return;}
  const bars=dailyBars(m.id,starts[range as keyof typeof starts].toISODate()!,end.toISODate()!);
  res.json({id:m.id,range,bars});
});
app.get("/api/markets/:id/intraday", (req, res) => {
  const m = markets.find((m) => m.id === req.params.id);
  if (!m) {
    res.status(404).json({ error: "Unknown market" });
    return;
  }
  const date = cache.get(m.id)?.sessionDate;
  res.json({
    id: m.id,
    sessionDate: date ?? null,
    points: date ? history(m.id, date) : [],
  });
});
app.get("/api/timeline", (req, res) => {
  const raw = req.query.date;
  if (typeof raw !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    res.status(400).json({ error: "Expected YYYY-MM-DD" });
    return;
  }
  const day = DateTime.fromISO(raw, { zone: "utc" });
  if (!day.isValid) {
    res.status(400).json({ error: "Invalid date" });
    return;
  }
  res.json({
    date: raw,
    sessions: Object.fromEntries(
      markets.map((m) => [m.id, hours(m, day).timeline]),
    ),
  });
});
app.get("/api/status", (_, res) =>
  res.json({
    demo,
    serverTime: new Date().toISOString(),
    markets: markets.length,
    countries: new Set(markets.map(m => m.country)).size,
    configuredFeeds: markets.filter(enabled).length,
    withQuotes: markets.filter(m => cache.has(m.id)).length,
    providers: providerHealth(providerNames),
    providerIssues: Object.fromEntries(issues),
    connections: clients.size,
  }),
);
app.get("/api/events", (req, res) => {
  const ip = ipKeyGenerator(req.ip ?? req.socket.remoteAddress ?? "unknown");
  if (clients.size >= maxClients) {
    res.status(503).json({ error: "Stream capacity reached" });
    return;
  }
  const count = connectionsByIp.get(ip) ?? 0;
  if (count >= maxPerIp) {
    res.status(429).json({ error: "Too many streams for this client" });
    return;
  }
  connectionsByIp.set(ip, count + 1);
  res.once("close", () => {
    clients.delete(res);
    const remaining = (connectionsByIp.get(ip) ?? 1) - 1;
    if (remaining) connectionsByIp.set(ip, remaining);
    else connectionsByIp.delete(ip);
  });
  res.set({
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-store, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  res.flushHeaders();
  clients.add(res);
  writeEvent(res, event("snapshot", snapshot()));
});
app.use("/api", (_, res) =>
  res.status(404).json({ error: "Unknown API endpoint" }),
);
app.get("/login", (req, res) => {
  const market = req.query.market;
  res.redirect(302, typeof market === "string" && /^[a-z0-9_-]{1,80}$/i.test(market) ? "/?market=" + market : "/");
});
if (built) {
  // Keep the provider's preview URL out of search results, even after attaching a custom domain.
  const previewHost = process.env.RENDER_EXTERNAL_HOSTNAME;
  if (previewHost) app.use((req, res, next) => {
    if (req.hostname === previewHost) res.set("X-Robots-Tag", "noindex");
    next();
  });
  // Serve route-specific titles, social cards and canonical URLs before React loads.
  app.get(["/heatmap", "/screener", "/compare", "/hours", "/calendar", "/watchlist", "/settings", "/status"], (req, res) => {
    const page = req.path.slice(1).replace(/\/$/, "").toLowerCase();
    res.sendFile(page + ".html", { root: dist, headers: { "Cache-Control": "no-cache" } });
  });
  app.use("/assets", express.static(resolve(dist, "assets"), { immutable: true, maxAge: "1y", fallthrough: false }));
  app.use(express.static(dist, {
    setHeaders: (res, path) => {
      if (path.endsWith(".html")) res.setHeader("Cache-Control", "no-cache");
    },
  }));
  app.get("/{*path}", (_, res) => res.status(404).sendFile(resolve(dist, "404.html"), { headers: { "Cache-Control": "no-cache" } }));
}
const port = Number(process.env.PORT || 4100),
  server = app.listen(port, process.env.HOST || "127.0.0.1", () => {
    const address = server.address();
    log.info({
      event: "ready",
      port: typeof address === "object" ? address?.port : port,
      demo,
      entries: markets.length,
      cachedQuotes: cache.size,
    });
    void poll();
  });
const pollTimer = setInterval(() => void poll(), 5000),
  heartbeat = setInterval(() => {
    pushChanges();
    broadcast("heartbeat", { time: new Date().toISOString() });
  }, 15000);
function stop() {
  if (stopping) return;
  stopping = true;
  clearInterval(pollTimer);
  clearInterval(heartbeat);
  for (const c of clients) c.end();
  server.close(() => {
    closeDb();
    process.exit(0);
  });
}
process.on("SIGTERM", stop);
process.on("SIGINT", stop);
