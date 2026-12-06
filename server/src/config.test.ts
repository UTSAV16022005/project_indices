import test from "node:test";
import assert from "node:assert/strict";
import { DateTime } from "luxon";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { z } from "zod";
import { markets } from "./markets.config.js";
import { hours } from "./hours.js";
import { quoteSchema, pointSchema } from "./providers.js";
import { root } from "./env.js";

test("all exchanges close on a non-trading Saturday and have a future opening", () => {
  const saturday = DateTime.fromISO("2026-11-21T12:00:00Z");
  for (const m of markets) {
    const h = hours(m, saturday);
    if (!m.sessions.length) {
      assert.equal(h.status, "UNKNOWN", m.id);
      assert.equal(h.nextOpen, null, m.id);
      continue;
    }
    assert.equal(h.status, "CLOSED", m.id);
    assert.ok(h.nextOpen && Date.parse(h.nextOpen) > +saturday, m.id);
  }
});
test("the bootstrap contains valid positive quotes with dated, chronological observations", () => {
  const rows = z
    .array(
      z.object({
        symbol: z.string(),
        quote: quoteSchema,
        points: z.array(pointSchema),
      }),
    )
    .parse(
      JSON.parse(
        readFileSync(resolve(root, "server/data/bootstrap.json"), "utf8"),
      ),
    );
  for (const r of rows) {
    assert.ok(r.points.length > 1);
    assert.ok(r.points.every((p, i) => !i || r.points[i - 1].t <= p.t));
    assert.ok(
      Math.abs(
        (r.quote.level / r.quote.previousClose - 1) * 100 - r.quote.percent,
      ) < 0.001,
    );
  }
});
test("registry IDs are unique and date overrides can open a Sunday in Mumbai", () => {
  assert.equal(new Set(markets.map((m) => m.id)).size, markets.length);
  const market = markets.find((m) => m.id === "ind")!;
  assert.equal(
    hours(market, DateTime.fromISO("2026-11-08T09:20:00Z")).status,
    "LIVE",
  );
});

test("next-year schedules have bounded, year-specific holiday coverage or expire safely", () => {
  const year = new Date().getUTCFullYear() + 1;
  for (const m of markets.filter(m => m.sessions.length)) {
    assert.ok(m.calendarRange, m.id + " lacks an audited date range");
    const january = DateTime.fromObject({ year, month: 1, day: 1 }, { zone: m.timezone });
    if (m.calendarRange[1] < january.toISODate()!) {
      assert.equal(hours(m, january, "REGULAR").status, "UNKNOWN", m.id);
      continue;
    }
    assert.ok(m.calendarRange[0] <= year + "-01-01" && m.calendarRange[1] >= year + "-12-31", m.id);
    assert.ok(m.holidays.some(d => d.startsWith(year + "-") && !d.endsWith("-01-01")), m.id);
  }
});

test("NYSE calendar covers the 2027 Christmas closure and Thanksgiving early close", () => {
  const ny = markets.find(m => m.id === "usa")!;
  assert.equal(hours(ny, DateTime.fromISO("2027-12-24T16:00Z")).status, "HOLIDAY");
  assert.equal(hours(ny, DateTime.fromISO("2027-11-26T15:00Z")).nextClose, "2027-11-26T18:00:00.000Z");
});
