import assert from "node:assert/strict";
import test from "node:test";
import type { Market } from "../../shared/types";
import { marketSummary } from "../src/marketSummary";

const now = Date.parse("2026-12-06T15:30:00Z");
function market(
  status: Market["status"],
  percent?: number,
  sessionDate = "2026-12-06",
  nextOpen?: string,
) {
  return {
    status,
    timezone: "UTC",
    quote: percent == null ? null : { percent, sessionDate },
    nextOpen,
  } as Market;
}

test("closed sessions use the latest quoted close and earliest known future opening", () => {
  const next = market("CLOSED", 2, "2026-12-04", "2026-12-06T21:00:00Z");
  const summary = marketSummary(
    [market("CLOSED", -1), next, market("CLOSED"), market("UNKNOWN")],
    now,
  );
  assert.deepEqual(summary, { live: 0, lastClose: true, next, breadth: 50, downShare: 50 });
});

test("open-session breadth excludes older quotes, missing prices and closed sessions", () => {
  const summary = marketSummary(
    [market("LIVE", -1), market("LIVE", 1, "2026-12-04"), market("LIVE"), market("CLOSED", 1)],
    now,
  );
  assert.deepEqual(summary, { live: 3, lastClose: false, next: undefined, breadth: 0, downShare: 100 });
  assert.equal(marketSummary([market("LIVE")], now).breadth, null);
  assert.equal(marketSummary([market("UNKNOWN")], now).lastClose, false);
});

test("flat prices are neutral and stale quotes do not distort breadth", () => {
  const stale: Market = { ...market("CLOSED", -1), quality: "Stale" };
  const result = marketSummary([market("CLOSED", 1), market("CLOSED", 0), stale], now);
  assert.equal(result.breadth, 50);
  assert.equal(result.downShare, 0);
});
