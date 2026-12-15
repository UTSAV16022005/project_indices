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
db.exec("CREATE TABLE IF NOT EXISTS daily_prices(id TEXT NOT NULL, day TEXT NOT NULL, close REAL NOT NULL, PRIMARY KEY(id,day))");
const putDaily = db.prepare("INSERT OR REPLACE INTO daily_prices(id,day,close) VALUES(?,?,?)");
// Bootstrap previously cached sessions from their last observed index level.
db.exec(`INSERT OR IGNORE INTO daily_prices SELECT id, day, json_extract(value,'$[#-1].v') FROM history WHERE json_array_length(value)>0 AND json_extract(value,'$[#-1].v')>0`);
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
    for (const { day, close } of o.closes ?? []) {
      if (day < o.quote.sessionDate && Number.isFinite(close) && close > 0)
        putDaily.run(id, day, close);
    }
    putDaily.run(id,o.quote.sessionDate,o.quote.level);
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
const baseline = db.prepare("SELECT close FROM daily_prices WHERE id=? AND day<=? AND day>=date(?,'-7 days') ORDER BY day DESC LIMIT 1");
const findDaily = db.prepare("SELECT day, close FROM daily_prices WHERE id=? AND day BETWEEN ? AND ? AND close>0 ORDER BY day");
export function dailyBars(id:string,from:string,to:string){
  return findDaily.all(id,from,to) as {day:string;close:number}[];
}
const week = db.prepare("SELECT day, close FROM daily_prices WHERE id=? AND day BETWEEN date(?,'-6 days') AND ? AND close>0 ORDER BY day");
export function weeklyCloses() {
  const result: Record<string, { day: string; close: number }[]> = {};
  for (const [id, quote] of cache) {
    const bars = week.all(id, quote.sessionDate, quote.sessionDate) as { day: string; close: number }[];
    if (bars.length >= 2) result[id] = bars;
  }
  return result;
}
export function periodReturns() {
  const result: Record<string,Record<string,number>> = {};
  for(const [id,quote] of cache){
    const date=new Date(quote.sessionDate+"T12:00:00Z");
    const month=new Date(date);
    month.setUTCDate(1); month.setUTCMonth(month.getUTCMonth()-1);
    const lastDay=new Date(Date.UTC(month.getUTCFullYear(),month.getUTCMonth()+1,0)).getUTCDate();
    month.setUTCDate(Math.min(date.getUTCDate(),lastDay));
    const ends={ "1W":new Date(+date-7*86400000), "1M":month, YTD:new Date(Date.UTC(date.getUTCFullYear(),0,0)) };
    result[id]={};
    for(const [period,end] of Object.entries(ends)){
      const day=end.toISOString().slice(0,10);
      const row=baseline.get(id,day,day) as {close:number}|undefined;
      if(row && row.close>0) result[id][period]=(quote.level/row.close-1)*100;
    }
  }
  return result;
}
export const closeDb = () => db.close();
