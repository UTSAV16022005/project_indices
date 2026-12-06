import { DateTime } from "luxon";
import type { Hours, MarketConfig, Status } from "../../shared/types.js";

type Interval = [DateTime, DateTime];
export function sessionsFor(m: MarketConfig, day: DateTime): Interval[] {
  const local = day.setZone(m.timezone).startOf("day");
  const key = local.toISODate()!;
  if (m.calendarRange && (key < m.calendarRange[0] || key > m.calendarRange[1])) return [];
  const times =
    m.overrides?.[key] ??
    (!m.weekdays.includes(local.weekday) || m.holidays.includes(key)
      ? []
      : (m.weeklySessions?.[local.weekday] ?? m.sessions));
  return times.map(([a, b]) => {
    const at = (s: string) => {
      const [hour, minute] = s.split(":").map(Number);
      return local.set({ hour, minute });
    };
    const start = at(a),
      end = at(b);
    return [start, end <= start ? end.plus({ days: 1 }) : end];
  });
}
const windows = new WeakMap<
  MarketConfig,
  {
    day: string;
    spans: Interval[];
    today: Interval[];
    timeline: [number, number][];
  }
>();
function windowFor(m: MarketConfig, now: DateTime) {
  const local = now.setZone(m.timezone).startOf("day"),
    utc = now.toUTC().startOf("day");
  const day = local.toISODate()! + "/" + utc.toISODate();
  const cached = windows.get(m);
  if (cached?.day === day) return cached;
  const spans: Interval[] = [];
  for (let offset = -10; offset <= 28; offset++)
    spans.push(...sessionsFor(m, local.plus({ days: offset })));
  const timeline: [number, number][] = spans
    .filter(([a, b]) => +a < +utc + 86400000 && +b > +utc)
    .map(([a, b]) => [
      Math.max(0, (+a - +utc) / 60000),
      Math.min(1440, (+b - +utc) / 60000),
    ]);
  const value = { day, spans, today: sessionsFor(m, local), timeline };
  windows.set(m, value);
  return value;
}
export function expectedSession(m: MarketConfig, now: DateTime) {
  if (!knownSchedule(m, now)) return undefined;
  return windowFor(m, now)
    .spans.filter(([a]) => a <= now)
    .at(-1)?.[0]
    .toISODate();
}
export function knownSchedule(m: MarketConfig, now: DateTime) {
  if (!m.sessions.length) return false;
  const day = now.setZone(m.timezone).toISODate()!;
  return !m.calendarRange || (day >= m.calendarRange[0] && day <= m.calendarRange[1]);
}
export function hours(
  m: MarketConfig,
  now: DateTime = DateTime.utc(),
  providerState?: string,
): Hours {
  if (!knownSchedule(m, now)) return { status: "UNKNOWN", timeline: [], nextOpen: null, nextClose: null };
  const { spans, today, timeline } = windowFor(m, now);
  const live = spans.find(([a, b]) => +now >= +a && +now < +b);
  const next = spans.find(([a]) => +a > +now);
  const key = now.setZone(m.timezone).toISODate()!;
  const lunch =
    today.length > 1 && now >= today[0][1] && now < today.at(-1)![0];
  let status: Status = live
    ? "LIVE"
    : lunch
      ? "LUNCH BREAK"
      : m.holidays.includes(key) && !today.length
        ? "HOLIDAY"
        : "CLOSED";
  const mapped: Record<string, Status> = {
    REGULAR: "LIVE",
    PRE: "PRE-MARKET",
    POST: "POST-MARKET",
    PREPRE: "CLOSED",
    POSTPOST: "CLOSED",
    CLOSED: "CLOSED",
  };
  if (
    providerState &&
    mapped[providerState] &&
    !(
      status === "LUNCH BREAK" && ["REGULAR", "CLOSED"].includes(providerState)
    ) &&
    !(status === "HOLIDAY" && mapped[providerState] === "CLOSED")
  )
    status = mapped[providerState];
  return {
    status,
    nextOpen: next?.[0].toUTC().toISO() ?? null,
    nextClose: (live ?? next)?.[1].toUTC().toISO() ?? null,
    timeline,
  };
}
