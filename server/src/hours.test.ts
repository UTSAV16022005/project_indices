import test from "node:test";
import assert from "node:assert/strict";
import { DateTime } from "luxon";
import { hours } from "./hours.js";
import type { MarketConfig } from "../../shared/types.js";
const ny: MarketConfig = {
  id: "usa",
  country: "USA",
  name: "United States",
  exchange: "NYSE",
  indexName: "S&P 500",
  symbol: "^GSPC",
  timezone: "America/New_York",
  weekdays: [1, 2, 3, 4, 5],
  sessions: [["09:30", "16:00"]],
  holidays: ["2026-11-26"],
  overrides: { "2026-11-27": [["09:30", "13:00"]] },
  lat: 40,
  lng: -74,
  region: "Americas",
};
const at = (s: string) => DateTime.fromISO(s, { zone: "utc" });
test("spring and autumn US DST change UTC open while local open stays fixed", () => {
  for (const [date, hour] of [
    ["2026-03-06", "14"],
    ["2026-03-09", "13"],
    ["2026-10-30", "13"],
    ["2026-11-02", "14"],
  ])
    assert.equal(
      hours(ny, at(date + "T00:00")).nextOpen,
      date + "T" + hour + ":30:00.000Z",
    );
});
test("weekend leads to next local business day", () => {
  const h = hours(ny, at("2026-11-21T15:00"));
  assert.equal(h.status, "CLOSED");
  assert.equal(h.nextOpen, "2026-11-23T14:30:00.000Z");
  assert.deepEqual(h.timeline, []);
});
test("holiday and early close", () => {
  assert.equal(hours(ny, at("2026-11-26T16:00")).status, "HOLIDAY");
  assert.equal(
    hours(ny, at("2026-11-27T17:00")).nextClose,
    "2026-11-27T18:00:00.000Z",
  );
  assert.equal(hours(ny, at("2026-11-27T18:00")).status, "CLOSED");
});
test("Tokyo lunch counts down to afternoon session", () => {
  const jp = {
    ...ny,
    timezone: "Asia/Tokyo",
    sessions: [
      ["09:00", "11:30"],
      ["12:30", "15:30"],
    ] as MarketConfig["sessions"],
  };
  const h = hours(jp, at("2026-11-20T03:00"));
  assert.equal(h.status, "LUNCH BREAK");
  assert.equal(h.nextOpen, "2026-11-20T03:30:00.000Z");
  assert.equal(h.timeline.length, 2);
});
test("Sun–Thu markets trade Sunday and close Friday", () => {
  const sa = {
    ...ny,
    timezone: "Asia/Riyadh",
    weekdays: [7, 1, 2, 3, 4],
    sessions: [["10:00", "15:00"]] as MarketConfig["sessions"],
  };
  assert.equal(hours(sa, at("2026-11-22T08:00")).status, "LIVE");
  assert.equal(hours(sa, at("2026-11-20T08:00")).status, "CLOSED");
});
test("provider pre/post state honored", () => {
  assert.equal(hours(ny, at("2026-11-23T13:00"), "PRE").status, "PRE-MARKET");
  assert.equal(hours(ny, at("2026-11-23T22:00"), "POST").status, "POST-MARKET");
});
test("timeline clips a New Zealand session that crosses UTC midnight", () => {
  const nz = {
    ...ny,
    timezone: "Pacific/Auckland",
    sessions: [["10:00", "16:45"]] as MarketConfig["sessions"],
  };
  const h = hours(nz, at("2026-11-20T00:00"));
  assert.deepEqual(h.timeline, [[0, 225]]);
});

test("a repeated regular-session flag cannot reopen a closed exchange", () => {
  assert.equal(hours(ny, at("2026-11-22T15:00"), "REGULAR").status, "CLOSED");
  assert.equal(hours(ny, at("2026-11-26T15:00"), "REGULAR").status, "HOLIDAY");
  assert.equal(hours(ny, at("2026-11-27T18:05"), "REGULAR").status, "CLOSED");
  assert.equal(hours(ny, at("2026-11-27T17:55"), "REGULAR").status, "LIVE");
});
