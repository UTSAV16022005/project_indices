import test from "node:test";
import assert from "node:assert/strict";
import { markets } from "./markets.config.js";
import { yahooChart } from "./providers.js";
import { closingObservation, closingProvider } from "./closing-feeds.js";

const market = markets.find((m) => m.id === "usa")!;
const thursday = Date.parse("2026-11-19T21:00:00Z") / 1000;
const friday = thursday + 86400;

test("daily changes require two valid distinct session dates", () => {
  const rows = [
    { day: "2026-02-28", value: 99 }, { day: "2026-02-28", value: 100 },
    { day: "2026-02-30", value: 700 }, { day: "2026-03-02", value: 110 },
    { day: "2099-12-01", value: 200 },
  ];
  const { quote } = closingObservation(rows, "Exchange", "UTC");
  assert.equal(quote.previousClose, 100);
  assert.equal(quote.level, 110);
  assert.equal(quote.sessionDate, "2026-03-02");
  assert.throws(() => closingObservation(rows.slice(0, 3), "Exchange", "UTC"));
});

test("the credentialed index feed uses the country's exact benchmark and rejects foreign prices", async t => {
  const m = markets.find(row => row.id === "pak")!;
  const old = process.env.TRADING_ECONOMICS_KEY;
  process.env.TRADING_ECONOMICS_KEY = "test";
  t.after(() => { if (old === undefined) delete process.env.TRADING_ECONOMICS_KEY; else process.env.TRADING_ECONOMICS_KEY = old; });
  t.mock.method(globalThis, "fetch", async (url: URL) => {
    if (url.pathname === "/markets/index") return Response.json([
      { Country: "South Korea", Name: "KSE 100", Symbol: "OTHER:IND" },
      { Country: "Pakistan", Name: "KSE 100", Symbol: "TEST:IND" },
    ]);
    assert.equal(decodeURIComponent(url.pathname), "/markets/historical/TEST:IND");
    return Response.json([
      { Symbol: "TEST:IND", Date: "2026-02-25T00:00:00", Close: 100 },
      { Symbol: "TEST:IND", Date: "26/02/2026", Close: 102 },
      { Symbol: "OTHER:IND", Date: "2026-02-27T00:00:00", Close: 1500 },
    ]);
  });
  const { quote } = await closingProvider(m)!.read(m);
  assert.equal(quote.sessionDate, "2026-02-26");
  assert.equal(quote.level, 102);
  assert.equal(quote.source, "Trading Economics (indicative)");
});

test("chart failover uses the previous distinct session and tolerates zero optional OHLC fields", async (t) => {
  t.mock.method(globalThis, "fetch", async (url: URL) => {
    if (url.searchParams.get("range") === "1y") return new Response(null, { status: 503 });
    const daily = url.searchParams.get("interval") === "1d";
    return Response.json({
      chart: {
        result: [
          {
            meta: {
              symbol: market.symbol,
              regularMarketPrice: 120,
              regularMarketTime: friday,
              previousClose: 75,
              regularMarketDayHigh: 0,
              regularMarketDayLow: 0,
            },
            timestamp: daily
              ? [thursday, friday - 300, friday]
              : [friday - 300, friday],
            indicators: {
              quote: [
                {
                  close: daily ? [100, 118, 120] : [118, 120],
                  open: daily ? [90, 110, 110] : [110, 118],
                  high: daily ? [100, 119, 0] : [119, 120],
                  low: daily ? [87, 109, 0] : [109, 118],
                },
              ],
            },
          },
        ],
      },
    });
  });
  const { quote, points, closes } = await yahooChart.read(market);
  assert.deepEqual(closes, [{ day: "2026-11-19", close: 100 }]);
  assert.equal(quote.previousClose, 100);
  assert.ok(Math.abs(quote.percent - 20) < 0.0001);
  assert.equal(quote.sessionDate, "2026-11-20");
  assert.equal(quote.asOf, "2026-11-20T21:00:00.000Z");
  assert.equal(quote.delayed, true);
  assert.equal(points.length, 2);
  assert.notEqual(quote.high, 0);
});

test("a provider error envelope cannot become a price observation", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ chart: { result: null, error: { code: "Not Found" } } }),
  );
  await assert.rejects(yahooChart.read(market));
});

test("session-restricted benchmarks ignore prices published outside trading hours", async t => {
  const argentina = markets.find(m => m.id === "arg")!;
  assert.equal(argentina.restrictToSessions, true);
  const close = Date.parse("2026-11-20T20:55:00Z") / 1000;
  const after = close + 3 * 3600;
  t.mock.method(globalThis, "fetch", async (url: URL) => {
    const daily = url.searchParams.get("interval") === "1d";
    return Response.json({ chart: { result: [{
      meta: { symbol: argentina.symbol, regularMarketTime: after, regularMarketPrice: 999 },
      timestamp: daily ? [close - 86400, close] : [close, after],
      indicators: { quote: [{ close: daily ? [90, 100] : [100, 999] }] },
    }] } });
  });
  const obs = await yahooChart.read({ ...argentina, id: "fixture" });
  assert.equal(obs.quote.level, 100);
  assert.equal(obs.quote.previousClose, 90);
  assert.ok(obs.points.every(p => p.t <= close * 1000));
});
