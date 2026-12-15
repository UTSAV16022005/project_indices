import assert from "node:assert/strict";
import test from "node:test";
import type { Market } from "../../shared/types";
import { markets } from "../../server/src/markets.config";
import { color, type MapColors } from "../src/globe/geo";
import { overview, worldView } from "../src/globe/framing";

function listing(id: string, lng: number, country = id): Market {
  return { ...markets[0], id, country, lat: 0, lng, status: "LIVE", quote: null,
    nextOpen: null, nextClose: null, timeline: [], feedAvailable: false, feedIssue: null, lastChecked: null };
}

test("live colour uses exchange hours, including when no quote is available", () => {
  const m = listing("a", 0);
  const palette: MapColors = { ocean:"#333333", land:"#444444", "no-quote":"#555555", flat:"#888888", "gain-low":"#234638", "gain-mid":"#226144", "gain-strong":"#19744d", "loss-low":"#553139", "loss-mid":"#823843", "loss-strong":"#9e3b4c", gain:"#008844", loss:"#aa2222", "open-land":"#bbbbbb", "map-line":"#111111", graticule:"#666666" };
  assert.equal(color(m, true, true, palette), palette["open-land"]);
  assert.equal(color(m, true, true, {...palette, gain:"#5588bb"}), palette["open-land"]);
  assert.equal(color(m, false, true, palette), palette.land);
  assert.equal(color({ ...m, status: "UNKNOWN" }, true, true, palette), palette.land);
  assert.equal(color(undefined, false, true, palette), palette.land);
});

test("world view frames the live cluster across the date line and counts a country once", () => {
  const rows = [listing("a", 0), listing("a2", 0, "a"), listing("a3", 0, "a"), listing("b", 178), listing("c", -179)];
  const input = { markets: rows, visible: new Set(rows.map(m => m.id)), liveOnly: true };
  assert.ok(Math.abs(worldView(input).lng) >= 178);
  assert.equal(worldView({ ...input, visible: new Set(["a"]) }).lng, 0);
  assert.deepEqual(worldView({ ...input, visible: new Set() }), overview);
  assert.deepEqual(worldView({ ...input, liveOnly: false }), overview);
});
