import { DateTime } from "luxon";
import type { MarketConfig, Point, Quote } from "../../shared/types.js";
import { sessionsFor } from "./hours.js";

// Deterministic fixtures. This module is called exclusively by the development demo adapter.
export function demoQuote(
  m: MarketConfig,
  now = DateTime.utc(),
): { quote: Quote; points: Point[] } {
  const seed = Array.from(m.symbol || m.id).reduce(
    (v, c) => (v * 31 + c.charCodeAt(0)) >>> 0,
    7,
  );
  let date = now.setZone(m.timezone).startOf("day");
  let intervals = sessionsFor(m, date);
  for (let days = 0; !intervals.length || now < intervals[0][0]; days++) {
    if (days >= 31) throw Error("No recent demo session");
    date = date.minus({ days: 1 });
    intervals = sessionsFor(m, date);
  }
  const end = Math.min(now.toMillis(), intervals.at(-1)![1].toMillis());
  const start = intervals[0][0].toMillis();
  const previousClose = 1000 + (seed % 44500);
  const pct = ((seed % 527) - 263) / 100;
  const points: Point[] = [];
  for (let t = start; t <= end; t += 300000) {
    if (!intervals.some(([a, b]) => t >= +a && t <= +b)) continue;
    const x = (t - start) / Math.max(300000, +intervals.at(-1)![1] - start);
    points.push({
      t,
      v:
        previousClose *
        (1 +
          (pct * x + Math.sin(x * 18 + seed) * Math.sin(Math.PI * x) * 0.19) /
            100),
    });
  }
  const level = points.at(-1)!.v;
  const values = points.map((p) => p.v);
  return {
    quote: {
      level,
      previousClose,
      open: values[0],
      high: Math.max(...values),
      low: Math.min(...values),
      change: level - previousClose,
      percent: (level / previousClose - 1) * 100,
      asOf: new Date(points.at(-1)!.t).toISOString(),
      sessionDate: date.toISODate()!,
      delayed: false,
      source: "Development fixture",
    },
    points,
  };
}
