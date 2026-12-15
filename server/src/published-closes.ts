import { DateTime } from "luxon";
import { z } from "zod";
import type { MarketConfig } from "../../shared/types.js";
import type { Provider } from "./providers.js";
import { closingObservation, download, sharedClose } from "./closing-feeds.js";
import { sessionsFor } from "./hours.js";

type Close = { day: string; value: number };
type Feed = {
  index: string;
  source: string;
  rows: (market: MarketConfig) => Promise<Close[]>;
};

const level = z.number().positive();
const timestamp = z.number().int().positive();
const series = z.array(z.tuple([timestamp, level]));

function dated(points: [number, number][], zone: string, multiplier = 1) {
  return points.slice(-270).map(([time, value]) => ({
    day: DateTime.fromMillis(time * multiplier, { zone }).toISODate()!, value,
  }));
}

function calendarDate(text: string, format: string) {
  const date = DateTime.fromFormat(text, format, { locale: "en", zone: "utc" });
  if (!date.isValid) throw Error("Invalid index date");
  return date.toISODate();
}

// These scripts contain literal daily observations. Never execute provider JavaScript.
function africanIndex(index: string, venue: string, code: string): Feed {
  return { index, source: "African Xchanges", async rows() {
    const text = await (await download("https://afx.kwayisi.org/chart/" + venue)).text();
    const chart = /series:\[\{name:'([^']+)',tooltip:\{valueDecimals:\d+\},data:\[(.*?)\]\}\]/s.exec(text);
    if (!chart || chart[1] !== code || chart[2].includes("name:")) throw Error("Unexpected index chart");
    const rows = [...chart[2].matchAll(/\[d\("(\d{4}-\d\d-\d\d)"\),(\d+(?:\.\d+)?)\]/g)];
    if (rows.length !== chart[2].split("[d(").length - 1) throw Error("Incomplete daily series");
    return rows.slice(-270).map(r => ({ day: r[1], value: Number(r[2]) }));
  }};
}

function isinChart(index: string, source: string, host: string, isin: string): Feed {
  return { index, source, async rows() {
    const html = await (await download("https://" + host + "/en/indeks-366/365?isin=" + isin)).text();
    const raw = /this\.WebChartData\s*=\s*(\{[^;]+\})\s*;/.exec(html);
    if (!raw) throw Error("Missing index chart");
    const { moves } = z.object({ isin: z.literal(isin), moves: z.object({
      date: z.array(z.iso.datetime({ offset: true })), value: z.array(z.coerce.number().positive()),
    }) }).parse(JSON.parse(raw[1]));
    if (moves.date.length !== moves.value.length) throw Error("Misaligned daily series");
    return moves.date.map((date, i) => ({ day: date.slice(0, 10), value: moves.value[i] }));
  }};
}

async function pakistanSummary(requested?: string): Promise<Close> {
  const html = await (await download("https://www.ksestocks.com/MarketSummary", requested
    ? { method: "POST", body: new URLSearchParams({ sdate: requested }) } : undefined)).text();
  const day = /name="sdate"[^>]*value="(\d{4}-\d\d-\d\d)"/.exec(html)?.[1];
  const row = html.split(/<\/tr>/i).find(line => line.includes(">KSE-100</td>"));
  const cells = [...(row ?? "").matchAll(/<td\b[^>]*>([^<]*)<\/td>/gi)].map(m => m[1].trim());
  if (!day || (requested && day !== requested) || cells[0] !== "KSE-100" || cells[1] !== "KSE-100 Index" ||
      !/Open\s+High\s+Low\s+Close\s+Change/.test(html.replace(/<[^>]*>/g, " "))) {
    throw Error("Unexpected KSE market summary");
  }
  return { day, value: level.parse(Number(cells[5]?.replaceAll(",", ""))) };
}

const feeds: Record<string, Feed> = {
  bwa: africanIndex("Domestic Company Index", "bse", "BSE-DCI"),
  gha: africanIndex("GSE Composite Index", "gse", "GSE-CI"),
  ken: africanIndex("NSE All Share Index", "nse", "NASI"),
  mwi: africanIndex("Malawi All Share Index", "mse", "MASI"),
  nga: africanIndex("NGX All-Share Index", "ngx", "ASI"),
  uga: africanIndex("USE All Share Index", "use", "ALSI"),
  zmb: africanIndex("LuSE All Share Index", "luse", "LASI"),
  zwe: africanIndex("ZSE All Share Index", "zse", "ZSE-ASI"),
  hrv: isinChart("CROBEX", "Zagreb Stock Exchange", "zse.hr", "HRZB00ICBEX6"),
  svn: isinChart("SBITOP", "Ljubljana Stock Exchange", "ljse.si", "SI0026109882"),
  bgd: { index: "DSEX", source: "Dhaka Stock Exchange", async rows() {
    const raw = await (await download("https://www.dse.com.bd/api/live/index-history?code=DSEX&range=1Y")).json();
    const data = z.object({ key: z.literal("DSEX"), range: z.literal("1Y"),
      points: z.array(z.object({ t: z.string(), value: level })),
    }).parse(raw);
    return data.points.map(p => ({ day: calendarDate(p.t.replace("'", ""), "d MMM yy"), value: p.value }));
  }},
  npl: { index: "NEPSE Index", source: "ShareSansar", async rows(m) {
    const url = new URL("https://www.sharesansar.com/index-history-data");
    const now = DateTime.now().setZone(m.timezone);
    url.search = new URLSearchParams({ index_id: "12", from: now.minus({ days: 35 }).toISODate()!,
      to: now.toISODate()!, start: "0", length: "50", draw: "1" }).toString();
    const raw = await (await download(url, { headers: { "X-Requested-With": "XMLHttpRequest", Accept: "application/json" } })).json();
    const data = z.object({ data: z.array(z.object({
      index_id: z.literal(12), current: z.coerce.number().positive(), published_date: z.iso.date(),
    })) }).parse(raw);
    return data.data.map(row => ({ day: row.published_date, value: row.current }));
  }},
  bhs: { index: "BISX All Share", source: "Bahamas International Securities Exchange", async rows() {
    const html = await (await download("https://www.bisxbahamas.com/index-information")).text();
    const raw = /const chartData\s*=\s*(\[\["Month","Value"\][^;]+\])\s*;/.exec(html);
    if (!raw || !html.includes("All Share Index")) throw Error("Missing BISX All Share history");
    const data = z.array(z.tuple([z.string(), level])).parse(JSON.parse(raw[1]).slice(1));
    return data.map(([day, value]) => ({ day: calendarDate(day, "d MMM yyyy"), value }));
  }},
  brb: { index: "BSE Composite", source: "Barbados Stock Exchange", async rows() {
    const html = await (await download("https://bse.com.bb/")).text();
    const chart = /data-name="BSE Composite" data-chart="([^"]+)"/.exec(html);
    if (!chart) throw Error("Missing Barbados composite chart");
    // The chart encodes date labels at midnight UTC, not at a local trade time.
    return dated(series.parse(JSON.parse(chart[1])), "utc");
  }},
  bmu: { index: "RG/BSX Index", source: "Bermuda Stock Exchange", async rows() {
    const html = await (await download("https://www.bsx.com/bsx-index-history")).text();
    const table = /<th>Index Date<\/th>\s*<th>Index Value<\/th>([\s\S]*?)<\/table>/.exec(html);
    if (!table || !html.includes("BSX Index Graph")) throw Error("Missing BSX index table");
    const cells = table[1].matchAll(/<tr>\s*<td>(\d{4}\/\d\d\/\d\d)<\/td>\s*<td>([\d,.]+)<\/td>/g);
    return Array.from(cells).slice(0, 270).map(r => ({
      day: r[1].replaceAll("/", "-"), value: Number(r[2].replaceAll(",", "")),
    }));
  }},
  dza: { index: "DZAIRINDEX", source: "Algiers Stock Exchange", async rows() {
    const html = await (await download("https://www.sgbv.dz/")).text();
    const raw = /name\s*:\s*'Dzair Indice',\s*data\s*:\s*(\[\[.*?\]\])/s.exec(html);
    if (!raw) throw Error("Missing DZAIR index series");
    return dated(series.parse(JSON.parse(raw[1])), "utc");
  }},
  mmr: { index: "MYANPIX", source: "Yangon Stock Exchange", async rows() {
    const html = await (await download("https://ysx-mm.com/")).text();
    const chart = z.object({
      series: z.tuple([z.unknown(), z.object({ label: z.literal("MYANPIX") })]),
      data: z.array(z.tuple([z.string(), level])),
    });
    for (const raw of html.matchAll(/var visualizer = (\{[^\r\n]+\});/g)) {
      const { charts } = z.object({ charts: z.record(z.string(), z.unknown()) }).parse(JSON.parse(raw[1]));
      for (const item of Object.values(charts)) {
        const result = chart.safeParse(item);
        if (result.success) return result.data.data.map(([day, value]) => ({
          day: calendarDate(day, "d-MMM-yy"), value,
        }));
      }
    }
    throw Error("Missing MYANPIX series");
  }},
  ven: { index: "IBC", source: "Caracas Stock Exchange", async rows() {
    const body = new URLSearchParams({ action: "chartsData", indice: "ibc", variacion: "anual" });
    const url = "https://www.bolsadecaracas.com/wp-admin/admin-ajax.php";
    const raw = await (await download(url, { method: "POST", body })).json();
    const data = z.object({ CUR_IBC_ANUAL: z.array(z.object({
      HORA: z.string(), PRECIO: z.coerce.number().positive(),
    })) }).parse(raw);
    return data.CUR_IBC_ANUAL.map(r => ({ day: calendarDate(r.HORA, "dd/MM/yyyy"), value: r.PRECIO }));
  }},
  mlt: { index: "MSE Equity Price Index", source: "Malta Stock Exchange", async rows(m) {
    const raw = await (await download("https://www.borzamalta.com.mt/api/graph/MSE")).json();
    const { items } = z.object({ items: z.array(z.object({ x: timestamp, y: level })) }).parse(raw);
    return dated(items.map(p => [p.x, p.y]), m.timezone);
  }},
  mus: { index: "SEMDEX", source: "Stock Exchange of Mauritius", async rows(m) {
    const url = "https://www.stockexchangeofmauritius.com/indices-graph?filename=SEMDEX";
    const raw = await (await download(url)).json();
    return dated(z.object({ data: series }).parse(raw).data, m.timezone);
  }},
  cze: { index: "PX", source: "Prague Stock Exchange", async rows(m) {
    const raw = await (await download("https://www.pse.cz/api/index-chart?indexName=PX&range=_1Y")).json();
    const { data } = z.object({ data: z.object({ value: series, intervalChangeValues: z.object({
      endDate: z.iso.date(), endValue: level,
    }) }) }).parse(raw);
    // The first point is a synthetic range boundary carrying the previous close.
    const rows = dated(data.value.slice(1), m.timezone);
    const last = rows.at(-1);
    if (last?.day !== data.intervalChangeValues.endDate || last.value !== data.intervalChangeValues.endValue)
      throw Error("Inconsistent PX history");
    return rows;
  }},
  tza: { index: "DSE All Share Index", source: "Dar es Salaam Stock Exchange", async rows(m) {
    const html = await (await download("https://dse.co.tz/")).text();
    const raw = /\{"name":"DSEI","close":[^{}]+\}/.exec(html.replaceAll('\\"', '"'));
    if (!raw) throw Error("Missing DSEI series");
    const chart = z.object({ name: z.literal("DSEI"), close: level, series }).parse(JSON.parse(raw[0]));
    if (chart.series.at(-1)?.[1] !== chart.close) throw Error("Inconsistent DSEI history");
    return dated(chart.series, m.timezone, 1000);
  }},
  pak: { index: "KSE 100", source: "KSEStocks", async rows(m) {
    const last = await pakistanSummary();
    const date = DateTime.fromISO(last.day, { zone: m.timezone });
    const rows = [last];
    const today = DateTime.now().setZone(m.timezone);
    const count = last.day === today.toISODate() && today.hour < 18 ? 3 : 2;
    for (let i = 1; i <= 10 && rows.length < count; i++) {
      const prior = date.minus({ days: i });
      if (sessionsFor(m, prior).length) rows.push(await pakistanSummary(prior.toISODate()!));
    }
    return rows;
  }},
};

export function publishedProvider(m: MarketConfig): Provider | undefined {
  const feed = feeds[m.id];
  if (!feed || feed.index !== m.indexName) return;
  return { name: feed.source, read: () => sharedClose("published:" + m.id, async () => {
    const rows = await feed.rows(m);
    // Daily charts can carry an in-progress final bar. Allow time for closing auctions
    // and publication, including at venues where no session calendar is configured.
    const local = DateTime.now().setZone(m.timezone);
    const cutoff = local.minus({ hours: 18 }).toISODate()!;
    return closingObservation(rows.filter(r => r.day <= cutoff), feed.source, m.timezone);
  }) };
}
