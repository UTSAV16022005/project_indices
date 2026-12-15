import { DateTime } from "luxon";
import { z } from "zod";
import type { MarketConfig } from "../../shared/types.js";
import type { Observation, Provider } from "./providers.js";
import { hasIndicativeSeries, indicativeCloses } from "./trading-economics.js";

type Close = { day: string; value: number };
const bulletins = {
  "BRVM Composite": {
    url: "https://www.brvm.org/fr/bulletins-officiels-de-la-cote",
    file: /^\/sites\/default\/files\/boc_(\d{8})(?:_\d+)?\.pdf$/i,
    level: /BRVM COMPOSITE\s+([\d ]+,\d{2})/i,
    source: "BRVM official bulletin",
    zone: "Africa/Abidjan",
  },
  "BVMAC All Share Index": {
    url: "https://www.bvm-ac.org/bulletin-officiel-de-la-cote-boc/",
    file: /^\/wp-content\/uploads\/\d{4}\/\d{2}\/BOC[-_](\d{8})(?:[-_]\d+)?\.pdf$/i,
    level: /BVMAC ALL SHARE INDEX\s+([\d ]+,\d{2})/i,
    source: "BVMAC official bulletin",
    zone: "Africa/Douala",
  },
};
type Bulletin = (typeof bulletins)[keyof typeof bulletins];

export async function download(url: URL | string, init?: RequestInit) {
  const response = await fetch(url, { ...init, signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw Error("Closing feed unavailable");
  return response;
}

export function closingObservation(rows: Close[], source: string, zone: string): Observation {
  const today = DateTime.now().setZone(zone).toISODate()!;
  const byDate = new Map(rows.filter(r => Number.isFinite(r.value) && r.value > 0 &&
    /^\d{4}-\d\d-\d\d$/.test(r.day) && r.day <= today && DateTime.fromISO(r.day).isValid).map(r => [r.day, r.value]));
  const sorted = [...byDate].sort(([a], [b]) => a.localeCompare(b));
  if (sorted.length < 2) throw Error("Two dated closes required");
  const [sessionDate, level] = sorted.at(-1)!;
  const previousClose = sorted.at(-2)![1];
  const day = DateTime.fromISO(sessionDate, { zone });
  if (!day.isValid || day > DateTime.now()) throw Error("Invalid closing date");
  return {
    quote: { level, previousClose, open: null, high: null, low: null,
      change: level - previousClose, percent: (level / previousClose - 1) * 100,
      source, frequency: "eod", delayed: true, sessionDate, asOf: day.toUTC().toISO()! },
    points: [],
    closes: sorted.slice(0, -1).map(([day, close]) => ({ day, close })),
  };
}

async function bulletinClose(url: URL, date: string, venue: Bulletin): Promise<Close> {
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const bytes = new Uint8Array(await (await download(url)).arrayBuffer());
  const pdf = await getDocument({ data: bytes, isEvalSupported: false, verbosity: 0 }).promise;
  try {
    const content = await (await pdf.getPage(1)).getTextContent();
    const page = content.items.map(i => "str" in i ? i.str : "").join(" ").replace(/\s+/g, " ");
    const day = DateTime.fromFormat(date, "yyyyMMdd", { zone: venue.zone, locale: "fr" });
    const dateMatches = [day.toFormat("dd/MM/yyyy"), day.toFormat("d MMMM yyyy"), day.toFormat("dd MMMM yyyy")]
      .some(t => page.toLowerCase().includes(t.toLowerCase()));
    const value = Number(venue.level.exec(page)?.[1].replace(/ /g, "").replace(",", "."));
    if (!dateMatches || !Number.isFinite(value) || value <= 0) throw Error("Unrecognized bulletin");
    return { day: day.toISODate()!, value };
  } finally { await pdf.destroy(); }
}

async function readBulletins(venue: Bulletin) {
  const html = await (await download(venue.url)).text();
  const files = new Map<string, URL>();
  for (const m of html.matchAll(/href=["']([^"']+\.pdf)["']/gi)) {
    const url = new URL(m[1], venue.url);
    if (url.origin !== new URL(venue.url).origin) continue;
    const date = venue.file.exec(url.pathname)?.[1];
    if (date && !files.has(date)) files.set(date, url);
  }
  const latest = [...files].sort(([a], [b]) => b.localeCompare(a)).slice(0, 2);
  const rows = await Promise.all(latest.map(([date, url]) => bulletinClose(url, date, venue)));
  return closingObservation(rows, venue.source, venue.zone);
}
const shared = new Map<string, { expires: number; pending: Promise<Observation> }>();
export function sharedClose(key: string, read: () => Promise<Observation>, ttl = 3600000) {
  const hit = shared.get(key);
  if (hit && hit.expires > Date.now()) return hit.pending;
  const pending = read().catch(error => { shared.delete(key); throw error; });
  shared.set(key, { expires: Date.now() + ttl, pending });
  return pending;
}

// The federation's daily indicator bulletin identifies the national benchmark for each table.
const federation: Record<string, [string, string]> = {
  bhr: ["Bahrain All Share Index", "bahrain-bourse"], irq: ["ISX 60", "iraq-stock-exchange"],
  jor: ["ASE General Index", "amman-stock-exchange"], lbn: ["Audi Price Index", "beirut-stock-exchange"],
  omn: ["MSX 30", "muscat-stock-exchange"], pse: ["Al-Quds Index", "palestine-exchange"],
  syr: ["Damascus Weighted Index", "damascus-securities-exchange"], tun: ["TUNINDEX", "tunis-stock-exchange"],
};

async function readCaribbean() {
  const body = new URLSearchParams({ action: "ecse_get_trade_data", tradedata: "equities_index", page: "1", size: "5",
    "sorters[0][field]": "dailyindices_close_date", "sorters[0][dir]": "DESC",
    "filters[0][field]": "dailyindices_close_index_name", "filters[0][type]": "=", "filters[0][value]": "ECSE EC Share Index" });
  const res = await download("https://www.ecseonline.com/wp-admin/admin-ajax.php", { method: "POST", body });
  const rows = z.object({ data: z.array(z.object({ dailyindices_close_date: z.iso.date(),
    dailyindices_close_index_name: z.literal("ECSE EC Share Index"), dailyindices_close_index_value: z.coerce.number().positive() })) }).parse(await res.json());
  return closingObservation(rows.data.map(r => ({ day: r.dailyindices_close_date, value: r.dailyindices_close_index_value })),
    "Eastern Caribbean Securities Exchange", "America/St_Kitts");
}

async function readColombo() {
  const res = await download("https://www.cse.lk/api/dailyMarketSummery", { method: "POST" });
  const rows = z.array(z.array(z.object({ tradeDate: z.number(), asi: z.number().positive() }))).parse(await res.json());
  return closingObservation(rows.flat().map(r => ({ day: DateTime.fromMillis(r.tradeDate, { zone: "Asia/Colombo" }).toISODate()!,
    value: r.asi })), "Colombo Stock Exchange", "Asia/Colombo");
}

export function closingProvider(m: MarketConfig): Provider | undefined {
  const baltic = ({ est: "OMXTGI", lva: "OMXRGI", ltu: "OMXVGI" } as Record<string, string>)[m.id];
  if (baltic && m.symbol === "^" + baltic) return { name: "Nasdaq Baltic", read: () => sharedClose(baltic, async () => {
    const now = DateTime.now().setZone(m.timezone);
    const url = new URL("https://nasdaqbaltic.com/statistics/en/charts/charts_data_json");
    url.search = new URLSearchParams({ filter: "1", "indexes[]": baltic, start: now.minus({ days: 18 }).toISODate()!, end: now.toISODate()! }).toString();
    const result = z.object({ status: z.literal("OK"), data: z.object({ charts: z.array(z.object({
      id: z.string(), type: z.string(), data: z.array(z.tuple([z.number(), z.number()]).rest(z.unknown())),
    })) }) }).parse(await (await download(url)).json());
    const series = result.data.charts.find(c => c.id === baltic && c.type === "index");
    return closingObservation((series?.data ?? []).filter(p => !p.includes("prev")).map(([t, value]) => ({
      day: DateTime.fromMillis(t, { zone: m.timezone }).toISODate()!, value,
    })), "Nasdaq Baltic", m.timezone);
  }) };
  const venue = bulletins[m.indexName as keyof typeof bulletins];
  if (venue) return { name: venue.source, read: () => sharedClose(venue.url, () => readBulletins(venue)) };
  if (m.exchange === "Eastern Caribbean Securities Exchange" && m.indexName === "EC Share Index") return {
    name: "Eastern Caribbean Securities Exchange", read: () => sharedClose("ECSE", readCaribbean),
  };
  if (m.id === "lka" && m.indexName === "All Share Price Index") return { name: "Colombo Stock Exchange", read: readColombo };
  const member = federation[m.id];
  if (member && member[0] === m.indexName) return { name: "Arab Federation of Capital Markets", async read() {
    const url = new URL(member[1], "https://www.arab-exchanges.org/exchange/");
    const html = await (await download(url)).text();
    const rows = [...html.matchAll(/<div class="mobtitle">Date<\/div>\s*<div class="value">(\d{4}-\d{2}-\d{2})<\/div>\s*<\/div>\s*<div class="cell">\s*<div class="mobtitle">Price Index<\/div>\s*<div class="value">([\d,.]+)<\/div>/gi)];
    return closingObservation(rows.map(r => ({ day: r[1], value: Number(r[2].replace(/,/g, "")) })),
      "Arab Federation of Capital Markets", m.timezone);
  }};
  if (m.id === "rus" && m.indexName === "MOEX Russia Index") return {
    name: "Moscow Exchange",
    async read() {
      const url = new URL("https://iss.moex.com/iss/history/engines/stock/markets/index/securities/IMOEX.json");
      url.search = new URLSearchParams({ from: DateTime.utc().minus({ days: 30 }).toISODate()!,
        "iss.meta": "off", "history.columns": "SECID,BOARDID,TRADEDATE,CLOSE" }).toString();
      const data = z.object({ history: z.object({ columns: z.array(z.string()), data: z.array(z.array(z.unknown())) }) })
        .parse(await (await download(url)).json()).history;
      if (data.columns.join() !== "SECID,BOARDID,TRADEDATE,CLOSE") throw Error("Unexpected MOEX history");
      return closingObservation(data.data.flatMap(([code, board, day, value]) =>
        code === "IMOEX" && board === "SNDX" && typeof day === "string" && typeof value === "number" ? [{ day, value }] : []),
        "Moscow Exchange", m.timezone);
    },
  };
  if (hasIndicativeSeries(m)) {
    const source = "Trading Economics (indicative)";
    return { name: source, read: () => sharedClose("te/" + m.id, async () =>
        closingObservation(await indicativeCloses(m), source, m.timezone), 12 * 3600000) };
  }
  if (!m.msciCode || !m.msciCurrency || process.env.MSCI_LICENSED !== "true") return;
  return { name: "MSCI", async read() {
    const now = DateTime.utc(), url = new URL("https://app2.msci.com/products/service/index/indexmaster/getLevelDataForGraph");
    url.search = new URLSearchParams({ index_codes: m.msciCode!, currency_symbol: m.msciCurrency!, index_variant: "STRD",
      start_date: now.minus({ days: 28 }).toFormat("yyyyMMdd"), end_date: now.toFormat("yyyyMMdd"), data_frequency: "DAILY" }).toString();
    const result = z.object({ msci_index_code: z.literal(m.msciCode!), ISO_currency_symbol: z.literal(m.msciCurrency!),
      index_variant_type: z.literal("STRD"), indexes: z.object({ INDEX_LEVELS: z.array(z.object({
        calc_date: z.number(), level_eod: z.number().nullable(),
      })) }) }).parse(await (await download(url)).json());
    return closingObservation(result.indexes.INDEX_LEVELS.flatMap(r => r.level_eod ? [{
      day: DateTime.fromFormat(String(r.calc_date), "yyyyMMdd", { zone: "utc" }).toISODate()!, value: r.level_eod,
    }] : []), "MSCI", m.timezone);
  }};
}
