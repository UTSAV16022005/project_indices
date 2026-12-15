import { strict as assert } from "node:assert";
import test from "node:test";
import { markets } from "./markets.config.js";
import { publishedProvider } from "./published-closes.js";
import { providersFor } from "./providers.js";

const market = (id: string) => markets.find(m => m.id === id)!;
const read = (id: string) => publishedProvider(market(id))!.read(market(id));
const day1 = Date.UTC(2025, 0, 2);
const day2 = Date.UTC(2025, 0, 3);
const points = [[day1, 100], [day2, 101]];
const chart = (code: string) =>
  "series:[{name:'" + code + "',tooltip:{valueDecimals:2},data:[[d(\"2025-01-02\"),100],[d(\"2025-01-03\"),101],]}]";
const isin = (id: string, value = ["100", "101"]) => "this.WebChartData = " + JSON.stringify({
  isin: id, moves: { date: ["2025-01-02T01:00:00+01:00", "2025-01-03T01:00:00+01:00"], value },
}) + ";";

test("published index selection checks the directory identity and returned series", async t => {
  assert.equal(publishedProvider({ ...market("ken"), indexName: "NGX All-Share Index" }), undefined);
  assert.equal(providersFor(market("ken"))[0].name, "African Xchanges");
  let body = chart("ASI");
  t.mock.method(globalThis, "fetch", async () => new Response(body));
  await assert.rejects(read("ken"), /Unexpected index/);
  body = chart("NASI").replace("101]", "null]");
  await assert.rejects(read("ken"), /Incomplete/);
  body = isin("SI0026109882");
  await assert.rejects(read("hrv"));
  body = isin("HRZB00ICBEX6", ["100"]);
  await assert.rejects(read("hrv"), /Misaligned/);
  body = JSON.stringify({ data: [{ index_id: 13, current: 500, published_date: "2025-01-03" }] });
  await assert.rejects(read("npl"));
});

test("published charts retain local session dates and previous closes without inventing intraday prices", async t => {
  const fixtures: Record<string, unknown> = {
    bwa: chart("BSE-DCI"), gha: chart("GSE-CI"), ken: chart("NASI"), mwi: chart("MASI"),
    nga: chart("ASI"), uga: chart("ALSI"), zmb: chart("LASI"), zwe: chart("ZSE-ASI"),
    hrv: isin("HRZB00ICBEX6"), svn: isin("SI0026109882"),
    bgd: { key: "DSEX", range: "1Y", points: [{t: "2 Jan '25", value: 100}, {t: "3 Jan '25", value: 101}] },
    npl: { data: [2, 3].map(d => ({ index_id: 12, published_date: "2025-01-0" + d, current: String(d + 98) })) },
    bhs: 'All Share Index; const chartData = [["Month","Value"],["02 Jan 2025",100],["03 Jan 2025",101]];',
    brb: 'data-name="BSE Local" data-chart="[]" data-name="BSE Composite" data-chart="' + JSON.stringify(points) + '"',
    bmu: 'BSX Index Graph<table><th>Index Date</th><th>Index Value</th><tr><td>2025/01/03</td><td>101</td></tr><tr><td>2025/01/02</td><td>100</td></tr></table>',
    dza: "name : 'Dzair Indice', data : " + JSON.stringify(points),
    mmr: "var visualizer = " + JSON.stringify({ charts: {
      other: { series: [{}, { label: "PLB INDEX" }], data: [["3-Jan-25", 500]] },
      main: { series: [{}, { label: "MYANPIX" }], data: [["2-Jan-25", 100], ["3-Jan-25", 101]] },
    } }) + ";",
    ven: { CUR_IBC_ANUAL: [{ HORA: "02/01/2025", PRECIO: "100" }, { HORA: "03/01/2025", PRECIO: "101" }] },
    mlt: { items: points.map(([x, y]) => ({ x, y })) },
    mus: { data: points },
    cze: { data: { value: [[day1 - 1, 300], ...points], intervalChangeValues: { endDate: "2025-01-03", endValue: 101 } } },
    tza: JSON.stringify({ name: "DSEI", close: 101, series: points.map(([x, y]) => [x / 1000, y]) }).replaceAll('"', '\\"'),
  };
  let raw: unknown;
  t.mock.method(globalThis, "fetch", async () => typeof raw === "string" ? new Response(raw) : Response.json(raw));
  for (const [id, fixture] of Object.entries(fixtures)) {
    raw = fixture;
    const { quote, closes, points } = await read(id);
    assert.equal(quote.sessionDate, "2025-01-03", id);
    assert.equal(quote.level, 101, id);
    assert.equal(quote.previousClose, 100, id);
    assert.equal(quote.frequency, "eod", id);
    assert.deepEqual(closes, [{ day: "2025-01-02", close: 100 }], id);
    assert.deepEqual(points, [], id);
  }
});

test("KSE 100 requires the requested prior trading date and the close column", async t => {
  let ignored = true;
  t.mock.method(globalThis, "fetch", async (_: string, init: RequestInit) => {
    const requested = (init.body as URLSearchParams | undefined)?.get("sdate");
    if (requested) assert.equal(requested, "2026-02-13");
    const day = ignored || !requested ? "2026-02-16" : requested;
    const fields = ["KSE-100", "KSE-100 Index", "55", "110", "40", requested ? "100" : "101", "1"];
    return new Response('<input name="sdate" value="' + day + '">Open High Low Close Change</tr><tr>' +
      fields.map(field => "<td>" + field + "</td>").join("") + "</tr>");
  });
  await assert.rejects(read("pak"), /Unexpected KSE/);
  ignored = false;
  assert.equal((await read("pak")).quote.change, 1);
});
