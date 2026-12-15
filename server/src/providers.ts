import { closingProvider } from "./closing-feeds.js";
import { publishedProvider } from "./published-closes.js";
import { providerSuccess, providerFailure } from "./provider-health.js";
import YahooFinance from "yahoo-finance2";
import { DateTime } from "luxon";
import { z } from "zod";
import type { MarketConfig, Point, Quote } from "../../shared/types.js";
import { sessionsFor } from "./hours.js";

const price = z.number().finite().positive(),
  optionalPrice = z
    .number()
    .nonnegative()
    .nullish()
    .transform((v) => (v && v > 0 ? v : null));
export const quoteSchema = z.object({
  level: price,
  previousClose: price,
  open: price.nullable(),
  high: price.nullable(),
  low: price.nullable(),
  change: z.number(),
  percent: z.number(),
  asOf: z.iso.datetime(),
  sessionDate: z.iso.date(),
  frequency: z.literal("eod").optional(),
  delayed: z.boolean(),
  source: z.string(),
});
export const pointSchema = z.object({
  t: z.number().int().positive(),
  v: price,
});
export type Observation = {
  quote: Quote;
  points: Point[];
  closes?: { day: string; close: number }[];
  marketState?: string;
};
export interface Provider {
  name: string;
  read: (m: MarketConfig) => Promise<Observation>;
}
async function json(url: URL, headers: Record<string, string> = {}) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(8500),
    headers: {
      "User-Agent": "MarketAtlas/1.0 (+https://github.com/UTSAV16022005/project_indices)",
      ...headers,
    },
  });
  if (!response.ok) throw Error("HTTP " + response.status);
  return response.json() as Promise<unknown>;
}
function observed(
  m: MarketConfig,
  level: number,
  prev: number,
  open: number | null,
  high: number | null,
  low: number | null,
  t: number,
  source: string,
  delayed = true,
): Observation {
  const time = new Date(t);
  const quote = quoteSchema.parse({
    level,
    previousClose: prev,
    open,
    high,
    low,
    change: level - prev,
    percent: (level / prev - 1) * 100,
    asOf: time.toISOString(),
    sessionDate: DateTime.fromJSDate(time, { zone: m.timezone }).toISODate(),
    source,
    delayed,
  });
  if (t > Date.now() + 300000) throw Error("Unexpected provider timestamp");
  return { quote, points: [{ t, v: level }] };
}
const yahoo = new YahooFinance({
  suppressNotices: ["yahooSurvey"],
  fetch: (url, opts) =>
    fetch(url, { ...opts, signal: AbortSignal.timeout(8500) }),
});
const batchSchema = z.object({
  symbol: z.string(),
  regularMarketPrice: price,
  regularMarketPreviousClose: price,
  regularMarketTime: z.coerce.date(),
  regularMarketOpen: optionalPrice,
  regularMarketDayHigh: optionalPrice,
  regularMarketDayLow: optionalPrice,
  marketState: z.string().optional(),
});
let yahooRetry = 0;
export async function batchQuotes(markets: MarketConfig[]) {
  const out = new Map<string, Observation>();
  if (!markets.length || Date.now() < yahooRetry) return out;
  try {
    const raw = await yahoo.quote(
      markets.map((m) => m.symbol),
      {},
      { validateResult: false },
    );
    for (const item of z.array(z.unknown()).parse(raw)) {
      const result = batchSchema.safeParse(item);
      if (!result.success) continue;
      const v = result.data,
        m = markets.find((m) => m.symbol === v.symbol);
      if (!m || m.restrictToSessions) continue;
      const o = observed(
        m,
        v.regularMarketPrice,
        v.regularMarketPreviousClose,
        v.regularMarketOpen ?? null,
        v.regularMarketDayHigh ?? null,
        v.regularMarketDayLow ?? null,
        +v.regularMarketTime,
        "Yahoo Finance",
      );
      out.set(m.id, { ...o, marketState: v.marketState });
    }
    if (out.size) providerSuccess("Yahoo batch");
    else if (markets.some(m => !m.restrictToSessions)) throw Error("Missing usable batch quotes");
  } catch (error) {
    providerFailure("Yahoo batch", markets.map(m => m.id), error);
    yahooRetry = Date.now() + 300000;
  }
  return out;
}
const chartSchema = z.object({
  chart: z.object({
    result: z
      .array(
        z.object({
          meta: z.object({
            symbol: z.string(),
            regularMarketTime: z.number(),
            regularMarketPrice: price,
            previousClose: optionalPrice,
            regularMarketDayHigh: optionalPrice,
            regularMarketDayLow: optionalPrice,
          }),
          timestamp: z.array(z.number()).optional(),
          indicators: z.object({
            quote: z.array(
              z.object({
                close: z.array(z.number().nullable()),
                open: z.array(optionalPrice).optional(),
                high: z.array(optionalPrice).optional(),
                low: z.array(optionalPrice).optional(),
              }),
            ),
          }),
        }),
      )
      .min(1),
  }),
});
async function chart(m: MarketConfig, range: string, interval: string) {
  const url = new URL(
    "https://query1.finance.yahoo.com/v8/finance/chart/" +
      encodeURIComponent(m.symbol),
  );
  url.search = new URLSearchParams({
    range,
    interval,
    includePrePost: "false",
  }).toString();
  const result = chartSchema.parse(await json(url)).chart.result[0];
  if (result.meta.symbol.toUpperCase() !== m.symbol.toUpperCase())
    throw Error("Symbol mismatch");
  const bars = result.indicators.quote[0];
  return {
    meta: result.meta,
    rows: (result.timestamp || []).flatMap((v, i) => {
      const close = bars?.close[i];
      return close && close > 0
        ? [
            {
              t: v * 1000,
              v: close,
              day: DateTime.fromSeconds(v, { zone: m.timezone }).toISODate()!,
              o: bars.open?.[i] ?? null,
              h: bars.high?.[i] ?? null,
              l: bars.low?.[i] ?? null,
            },
          ]
        : [];
    }),
  };
}
// Request a longer daily series once per symbol per process. Subsequent
// refreshes keep the smaller window used to calculate the daily change.
const loadedHistory = new Set<string>();
export const yahooChart: Provider = {
  name: "Yahoo chart",
  async read(m) {
    const [daily, five] = await Promise.all([
      loadedHistory.has(m.id)
        ? chart(m, "1mo", "1d")
        : chart(m, "1y", "1d").catch(() => chart(m, "1mo", "1d")),
      chart(m, "5d", "5m"),
    ]);
    const meta = five.meta;
    let asOf = meta.regularMarketTime * 1000,
      level = meta.regularMarketPrice;
    if (m.restrictToSessions) {
      const last = five.rows
        .filter((p) =>
          sessionsFor(m, DateTime.fromMillis(p.t, { zone: m.timezone })).some(
            ([a, b]) => p.t >= +a && p.t <= +b,
          ),
        )
        .at(-1);
      if (!last) throw Error("No exchange session bars");
      asOf = last.t;
      level = last.v;
    }
    const date = DateTime.fromMillis(asOf, { zone: m.timezone }).toISODate()!;
    const day = daily.rows.filter((p) => p.day === date).at(-1);
    const previous =
      daily.rows
        .filter(
          (p) =>
            p.day < date &&
            (!m.restrictToSessions ||
              sessionsFor(m, DateTime.fromMillis(p.t, { zone: m.timezone }))
                .length),
        )
        .at(-1)?.v ?? meta.previousClose;
    if (!previous) throw Error("Missing previous close");
    const points = five.rows
      .filter(
        (p) =>
          p.day === date &&
          p.t <= asOf &&
          (!m.restrictToSessions ||
            sessionsFor(m, DateTime.fromMillis(p.t, { zone: m.timezone })).some(
              ([a, b]) => p.t >= +a && p.t <= +b,
            )),
      )
      .map(({ t, v }) => ({ t, v }));
    const result = observed(
      m,
      level,
      previous,
      day?.o ?? five.rows.find((p) => p.day === date)?.o ?? null,
      day?.h ?? meta.regularMarketDayHigh ?? null,
      day?.l ?? meta.regularMarketDayLow ?? null,
      asOf,
      "Yahoo Finance",
    );
    if (points.at(-1)?.t === asOf) points.pop();
    const closes = daily.rows
      .filter(p => p.day && p.day < date && Number.isFinite(p.v) &&
        (!m.restrictToSessions || sessionsFor(m, DateTime.fromMillis(p.t, { zone: m.timezone })).length))
      .map(p => ({ day: p.day, close: p.v }));
    if (closes.length) loadedHistory.add(m.id);
    return { ...result, closes, points: [...points, ...result.points] };
  },
};
const numeric = z
  .union([z.string().regex(/^[0-9.]+$/), z.number()])
  .transform(Number)
  .pipe(price);
function endpoint(base: string, params: Record<string, string>) {
  const u = new URL(base);
  u.search = new URLSearchParams(params).toString();
  return u;
}
export function alternates(m: MarketConfig): Provider[] {
  const adapters: Provider[] = [];
  const twelve = m.twelveSymbol,
    finn = m.finnhubSymbol,
    poly = m.polygonSymbol;
  if (process.env.TWELVE_DATA_KEY && twelve)
    adapters.push({
      name: "Twelve Data",
      async read() {
        const v = z
          .object({
            symbol: z.string(),
            mic_code: z.string().optional(),
            close: numeric,
            previous_close: numeric,
            open: numeric,
            high: numeric,
            low: numeric,
            timestamp: z.number(),
            last_update_at: z.number().optional(),
            is_market_open: z.boolean().optional(),
          })
          .parse(
            await json(
              endpoint("https://api.twelvedata.com/quote", {
                symbol: twelve,
                ...(m.twelveMic ? { mic_code: m.twelveMic } : {}),
                apikey: process.env.TWELVE_DATA_KEY!,
              }),
            ),
          );
        if (v.symbol !== twelve || (m.twelveMic && v.mic_code !== m.twelveMic)) throw Error("Symbol or venue mismatch");
        const observation = observed(
          m,
          v.close,
          v.previous_close,
          v.open,
          v.high,
          v.low,
          (v.last_update_at ?? v.timestamp) * 1000,
          "Twelve Data",
        );
        return {
          ...observation,
          marketState:
            v.is_market_open === undefined
              ? undefined
              : v.is_market_open
                ? "REGULAR"
                : "CLOSED",
        };
      },
    });
  if (process.env.FINNHUB_KEY && finn)
    adapters.push({
      name: "Finnhub",
      async read() {
        const v = z
          .object({
            c: price,
            pc: price,
            o: price,
            h: price,
            l: price,
            t: z.number().positive(),
          })
          .parse(
            await json(
              endpoint("https://finnhub.io/api/v1/quote", { symbol: finn }),
              { "X-Finnhub-Token": process.env.FINNHUB_KEY! },
            ),
          );
        return observed(m, v.c, v.pc, v.o, v.h, v.l, v.t * 1000, "Finnhub");
      },
    });
  if (process.env.POLYGON_KEY && poly)
    adapters.push({
      name: "Polygon",
      async read() {
        const v = z
          .object({
            results: z
              .array(
                z.object({
                  ticker: z.string(),
                  value: price,
                  last_updated: z.number().positive(),
                  timeframe: z.string().optional(),
                  market_status: z.string().optional(),
                  session: z.object({
                    previous_close: price,
                    open: optionalPrice,
                    high: optionalPrice,
                    low: optionalPrice,
                  }),
                }),
              )
              .min(1),
          })
          .parse(
            await json(
              endpoint("https://api.polygon.io/v3/snapshot", { ticker: poly }),
              { Authorization: "Bearer " + process.env.POLYGON_KEY! },
            ),
          ).results[0];
        if (v.ticker !== poly) throw Error("Symbol mismatch");
        const observation = observed(
          m,
          v.value,
          v.session.previous_close,
          v.session.open ?? null,
          v.session.high ?? null,
          v.session.low ?? null,
          v.last_updated / 1e6,
          "Polygon",
          v.timeframe !== "REAL-TIME",
        );
        const states: Record<string, string> = {
          regular_trading: "REGULAR",
          early_trading: "PRE",
          late_trading: "POST",
          closed: "CLOSED",
        };
        return { ...observation, marketState: states[v.market_status || ""] };
      },
    });
  return adapters;
}

export function providersFor(m: MarketConfig): Provider[] {
  const published = publishedProvider(m);
  const closing = closingProvider(m);
  return [...(m.symbol ? [yahooChart] : []), ...alternates(m),
    ...(published ? [published] : []), ...(closing ? [closing] : [])];
}
