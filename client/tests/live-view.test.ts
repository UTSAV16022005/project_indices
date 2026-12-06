import assert from "node:assert/strict";
import test from "node:test";
import type { Market } from "../../shared/types";
import { markets } from "../../server/src/markets.config";
import { color, sessionPalette } from "../src/globe/geo";
import { overview, worldView } from "../src/globe/framing";

function listing(id: string, lng: number, country = id): Market {
  return { ...markets[0], id, country, lat: 0, lng, status: "LIVE", quote: null,
    nextOpen: null, nextClose: null, timeline: [], feedAvailable: false, feedIssue: null, lastChecked: null };
}

test("live colour uses exchange hours, including when no quote is available", () => {
  const m = listing("a", 0);
  assert.equal(color(m, false, true, true), sessionPalette.open);
  assert.equal(color(m, true, true, true), sessionPalette.accessibleOpen);
  assert.equal(color(m, false, false, true), sessionPalette.other);
  assert.equal(color({ ...m, status: "UNKNOWN" }, false, true, true), sessionPalette.other);
  assert.equal(color(undefined, false, false, true), sessionPalette.other);
});

test("world view frames the live cluster across the date line and counts a country once", () => {
  const rows = [listing("a", 0), listing("a2", 0, "a"), listing("a3", 0, "a"), listing("b", 178), listing("c", -179)];
  const input = { markets: rows, visible: new Set(rows.map(m => m.id)), liveOnly: true };
  assert.ok(Math.abs(worldView(input).lng) >= 178);
  assert.equal(worldView({ ...input, visible: new Set(["a"]) }).lng, 0);
  assert.deepEqual(worldView({ ...input, visible: new Set() }), overview);
  assert.deepEqual(worldView({ ...input, liveOnly: false }), overview);
});
