import type { MarketConfig } from "../../shared/types";
import { sessionTimes } from "../../shared/session-times";

function consecutiveSessions(start: string, end: string, market?: MarketConfig) {
  const day = 86400000;
  for (let t = Date.parse(start) + day; t < Date.parse(end); t += day) {
    const date = new Date(t);
    const iso = date.toISOString().slice(0, 10);
    if (!market?.sessions.length || (market.calendarRange && (iso < market.calendarRange[0] || iso > market.calendarRange[1]))) return false;
    if (sessionTimes(market, iso, date.getUTCDay() || 7).length) return false;
  }
  return true;
}
export interface Bar {
  day: string;
  close: number;
}
export function dailyReturns(bars: Bar[], market?: MarketConfig) {
  const returns = new Map<string, number>();
  for (let i = 1; i < bars.length; i++) {
    const previous = bars[i - 1],
      current = bars[i];
    if (previous.close > 0 && consecutiveSessions(previous.day, current.day, market))
      returns.set(
        previous.day + "/" + current.day,
        current.close / previous.close - 1,
      );
  }
  return returns;
}
export function correlation(
  left: Map<string, number>,
  right: Map<string, number>,
) {
  const pairs = [...left]
    .filter(([interval]) => right.has(interval))
    .map(([interval, x]) => [x, right.get(interval)!]);
  if (pairs.length < 2) return null;
  const mean = (i: number) =>
    pairs.reduce((sum, p) => sum + p[i], 0) / pairs.length;
  const x = mean(0),
    y = mean(1);
  let xy = 0,
    xx = 0,
    yy = 0;
  for (const [a, b] of pairs) {
    xy += (a - x) * (b - y);
    xx += (a - x) ** 2;
    yy += (b - y) ** 2;
  }
  return xx > 0 && yy > 0
    ? Math.max(-1, Math.min(1, xy / Math.sqrt(xx * yy)))
    : null;
}
