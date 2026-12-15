import type { MarketConfig, Session } from "./types.js";

/** Trading intervals for one exchange-local calendar date. */
export function sessionTimes(m: MarketConfig, day: string, weekday: number): Session[] {
  if (m.calendarRange && (day < m.calendarRange[0] || day > m.calendarRange[1])) return [];
  return m.overrides?.[day] ?? (
    !m.weekdays.includes(weekday) || m.holidays.includes(day)
      ? [] : (m.weeklySessions?.[weekday] ?? m.sessions)
  );
}
