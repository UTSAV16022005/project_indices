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
