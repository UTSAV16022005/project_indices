import assert from "node:assert/strict";
import test from "node:test";
import type { Market } from "../../shared/types";
import { bandLayout, breadth, coverageTree, ribbons } from "../src/screenerData";

function entry(id: string, percent?: number, region: Market["region"] = "Europe") {
  return {
    id, region, country: id.toUpperCase(), indexName: "Benchmark",
    quote: percent == null ? null : { percent },
  } as Market;
}
const rows = [
  entry("fra", 1), entry("ita", 1), entry("gbr", 0), entry("aus", -1, "Asia-Pacific"),
  { ...entry("stale", 10), quality: "Stale" as const },
  { ...entry("none"), feedAvailable: false },
  { ...entry("venue"), indexName: "Equity listings" },
  { ...entry("pending"), feedAvailable: true },
];

test("Sankey conserves market entries and handles missing and stale prices explicitly", () => {
  const { axes, bands } = ribbons(rows, "Day", undefined, false);
  assert.deepEqual(axes[1].nodes.map(n => [n.label, n.rows.length]), [
    ["Up", 2], ["Flat", 1], ["Down", 1], ["Stale", 1], ["No quote", 3],
  ]);
  assert.equal(bands.find(b => b.label === "Oceania → Down")?.rows[0].id, "aus");
  for (const axis of axes) {
    assert.equal(axis.nodes.reduce((n, node) => n + node.rows.length, 0), rows.length);
  }
  assert.equal(bands.flatMap(b => b.rows).length, rows.length);
});

test("Sankey orders regions by their destinations and keeps each band tied to its return", () => {
  const values = [entry("can", -2, "Americas"), entry("fra", 1), entry("jpn", 0, "Asia-Pacific")];
  const { axes, bands } = ribbons(values, "Day", undefined, false);
  assert.deepEqual(axes[0].nodes.map(n => n.label), ["Europe", "Asia-Pacific", "Americas"]);
  assert.deepEqual(axes[1].nodes.map(n => n.label), ["Up", "Flat", "Down"]);
  assert.ok(bands.every(b => b.color === b.stops[1].color && b.stops.every(node => node.rows.includes(b.rows[0]))));
});

test("Alluvial paths keep exact cohorts even when they meet and diverge", () => {
  const history = {
    fra: { "1W": 1, "1M": -2, YTD: 3 },
    ita: { "1W": -1, "1M": -2, YTD: -3 },
    gbr: { "1W": 0, "1M": 1, YTD: 0 },
    stale: { "1W": 1 },
  };
  const { axes, bands } = ribbons(rows, "Day", history, true);
  assert.deepEqual(bands.slice(0, 5).map(b => b.stops.map(s => s.label)), [
    ["Up","Up","Down","Up"], ["Up","Down","Down","Down"], ["Flat","Flat","Up","Flat"],
    ["Down","No history","No history","No history"], ["Stale","Stale","Stale","Stale"],
  ]);
  const { nodes, tracks } = bandLayout(axes, bands, 250, 44);
  for (const [node, {size, y}] of nodes) {
    const width = bands.filter(b => b.stops.includes(node)).reduce((w,b) => w + tracks.get(b)!.size, 0);
    assert.ok(size > 0 && Math.abs(size - width) < .00001);
    assert.ok(y >= size / 2 && y + size / 2 <= 250);
  }
  for (const {ys} of tracks.values()) assert.equal(ys.length, 4);
});

test("Convergence uses the pooled market count, with flat returns included and gaps excluded", () => {
  const day = breadth(rows, "Day");
  assert.equal(day.valid.length, 4);
  assert.equal(day.rising.length, 2);
  assert.equal(day.falling.length, 1);
  assert.deepEqual(day.groups.map(g => [g.label, g.rising.length, g.valid.length]), [["Europe", 2, 3], ["Oceania", 0, 1]]);
  assert.equal(breadth(rows, "1M", { fra: { "1M": 0 } }).valid.length, 1);
  assert.equal(breadth(rows, "YTD").valid.length, 0);
});

test("Quote coverage distinguishes missing feeds, venue listings and pending prices", () => {
  const { branches } = coverageTree(rows);
  assert.deepEqual(branches.map(b => b.parent.rows.length), [5, 3]);
  assert.deepEqual(branches[1].children.map(g => g.label), ["Awaiting quote","No feed","No benchmark"]);
  for (const b of branches) {
    assert.equal(b.children.flatMap(c => c.rows).length, b.parent.rows.length);
  }
});
