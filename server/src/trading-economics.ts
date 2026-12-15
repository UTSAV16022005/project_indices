import { DateTime } from "luxon";
import { z } from "zod";
import type { MarketConfig } from "../../shared/types.js";

// Provider names can differ from the local benchmark names in the directory.
const names: Record<string, string> = {
  bgd: "DSE Broad", bgr: "SOFIX", bih: "SASX 10", cze: "PX", gha: "GGSECI",
  hrv: "CROBEX", kaz: "KASE", ken: "Nairobi All Share", lao: "LSX Composite",
  mkd: "MBI 10", mng: "MSE 20", mus: "SEMDEX", nga: "NSE All Share",
  pak: "KSE 100", rou: "BET", srb: "BELEX 15", svk: "SAX", svn: "SBITOP",
  tza: "DSEI", uga: "USE All Share", ukr: "PFTS", ven: "IBC",
};
export function hasIndicativeSeries(m: MarketConfig) {
  return Boolean(process.env.TRADING_ECONOMICS_KEY && names[m.id]);
}

const instrument = z.object({ Country: z.string(), Name: z.string(), Symbol: z.string() });
let catalog: { expires: number; rows: Promise<z.infer<typeof instrument>[]> } | undefined;

async function request(path: string, params: Record<string, string> = {}) {
  const url = new URL(path, "https://api.tradingeconomics.com/markets/");
  url.search = new URLSearchParams({ ...params, f: "json", c: process.env.TRADING_ECONOMICS_KEY! }).toString();
  const response = await fetch(url, { signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw Error("Trading Economics data unavailable");
  return response.json();
}

export async function indicativeCloses(m: MarketConfig) {
  if (!catalog || catalog.expires <= Date.now()) {
    const rows = request("index").then(raw => z.array(z.unknown()).parse(raw).flatMap(row => {
      const parsed = instrument.safeParse(row);
      return parsed.success ? [parsed.data] : [];
    }));
    catalog = { expires: Date.now() + 86400000, rows };
    rows.catch(() => { if (catalog?.rows === rows) catalog.expires = Date.now() + 60000; });
  }
  const countries = m.id === "cze" ? ["Czechia", "Czech Republic"] : [m.name];
  const matches = (await catalog.rows).filter(r => countries.includes(r.Country) &&
    r.Name.toLowerCase() === names[m.id]?.toLowerCase() && /^[a-z\d._-]+:ind$/i.test(r.Symbol));
  if (matches.length !== 1) throw Error("Unconfirmed Trading Economics benchmark");
  const symbol = matches[0].Symbol;
  const today = DateTime.now().setZone(m.timezone);
  const result = await request("historical/" + encodeURIComponent(symbol), {
    d1: today.minus({ days: 28 }).toISODate()!, d2: today.toISODate()!,
  });
  const rows = z.array(z.object({ Symbol: z.string(), Date: z.string(), Close: z.number().nullable() })).parse(result);
  return rows.flatMap(row => {
    if (row.Symbol !== symbol || row.Close === null) return [];
    // Historical JSON can use day/month/year as well as an ISO timestamp.
    const day = row.Date.includes("/")
      ? DateTime.fromFormat(row.Date, "d/M/yyyy", { zone: "utc" }).toISODate()
      : row.Date.split("T")[0];
    return day ? [{ day, value: row.Close }] : [];
  });
}
