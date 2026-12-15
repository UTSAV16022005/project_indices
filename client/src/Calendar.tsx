import { useMemo, useState } from "react";
import { DateTime } from "luxon";
import { regions, type Market } from "../../shared/types";
import { useStore } from "./state";
import { useLists } from "./watchlists";
import { Page, download } from "./Page";
import { shortName } from "./format";
import "./calendar.css";

type CalendarEvent = { id: string; day: string; label: string; market: string };
function eventsFor(m: Market): CalendarEvent[] {
  const result = new Map<string, string>();
  for (const date of m.holidays) result.set(date, "Holiday");
  for (const [day, sessions] of Object.entries(m.overrides ?? {})) {
    const normal =
      m.weeklySessions?.[DateTime.fromISO(day).weekday] ?? m.sessions;
    const close = sessions.at(-1)?.[1];
    result.set(
      day,
      !close
        ? "Market closed"
        : normal.at(-1)?.[1] && close < normal.at(-1)![1]
          ? "Early close " + close
          : "Special session · closes " + close,
    );
  }
  return [...result].map(([day, label]) => ({
    id: m.id,
    day,
    label,
    market: m.exchange + " · " + shortName(m),
  }));
}
function exportCalendar(events: CalendarEvent[]) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//World Markets Globe//Market Calendar//EN",
    "CALSCALE:GREGORIAN",
  ];
  const stamp = DateTime.utc().toFormat("yyyyMMdd'T'HHmmss'Z'");
  for (const ev of events) {
    const summary = (ev.market + " · " + ev.label)
      .replaceAll("\\", "\\\\")
      .replaceAll(",", "\\,")
      .replaceAll(";", "\\;")
      .replace(/[\r\n]+/g, "\\n");
    lines.push(
      "BEGIN:VEVENT",
      "UID:" + ev.id + "-" + ev.day + "@worldmarketsglobe",
      "DTSTAMP:" + stamp,
      "DTSTART;VALUE=DATE:" + ev.day.replaceAll("-", ""),
      "DTEND;VALUE=DATE:" +
        DateTime.fromISO(ev.day).plus({ days: 1 }).toFormat("yyyyMMdd"),
      "SUMMARY:" + summary,
      "END:VEVENT",
    );
  }
  const encoder = new TextEncoder();
  const folded = lines.concat("END:VCALENDAR").map((line) => {
    let out = "",
      size = 0;
    for (const c of line) {
      const len = encoder.encode(c).length;
      if (size + len > 75) {
        out += "\r\n ";
        size = 1;
      }
      out += c;
      size += len;
    }
    return out;
  });
  download(
    "exchange-calendar.ics",
    "text/calendar;charset=utf-8",
    folded.join("\r\n") + "\r\n",
  );
}
export function Calendar() {
  const markets = useStore((s) => s.markets),
    lists = useLists();
  const [month, setMonth] = useState(() => DateTime.utc().startOf("month")),
    [region, setRegion] = useState(""),
    [id, setId] = useState(""),
    [mine, setMine] = useState(false);
  const [day, setDay] = useState("");
  const filtered = useMemo(
    () =>
      markets.filter(
        (m) =>
          (!region || m.region === region) &&
          (!id || m.id === id) &&
          (!mine || lists.some((l) => l.markets.includes(m.id))),
      ),
    [markets, region, id, mine, lists],
  );
  const events = useMemo(
    () =>
      filtered
        .flatMap(eventsFor)
        .sort(
          (a, b) =>
            a.day.localeCompare(b.day) || a.market.localeCompare(b.market),
        ),
    [filtered],
  );
  const start = month.toISODate()!,
    end = month.endOf("month").toISODate()!,
    today = DateTime.utc().toISODate()!;
  const inMonth = events.filter((e) => e.day >= start && e.day <= end);
  const upcoming = day
    ? inMonth.filter((e) => e.day === day)
    : events.filter((e) => e.day >= today).slice(0, 60);
  const unknown = filtered.filter(
    (m) =>
      !m.sessions.length ||
      !m.calendarRange ||
      m.calendarRange[1] < end ||
      m.calendarRange[0] > start,
  );
  function shift(n: number) {
    setMonth(month.plus({ months: n }));
    setDay("");
  }
  return (
    <Page subtitle="Exchange holidays, early closes and special sessions in exchange-local dates.">
      <div className="controls">
        <label>
          Region
          <select
            value={region}
            onChange={(e) => {
              setRegion(e.target.value);
              setId("");
            }}
          >
            <option value="">All regions</option>
            {regions.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
        <label>
          Market
          <select value={id} onChange={(e) => setId(e.target.value)}>
            <option value="">All markets</option>
            {markets
              .filter((m) => !region || m.region === region)
              .map((m) => (
                <option value={m.id} key={m.id}>
                  {m.name} · {shortName(m)}
                </option>
              ))}
          </select>
        </label>
        <label>
          <input
            type="checkbox"
            checked={mine}
            onChange={(e) => setMine(e.target.checked)}
          />
          My watchlist
        </label>
        <button
          disabled={!inMonth.length}
          onClick={() => exportCalendar(inMonth)}
        >
          Export month (.ics)
        </button>
      </div>
      {mine && !filtered.length && (
        <p>
          No saved indices match these filters. Add markets from your watchlist.
        </p>
      )}
      <div className="calendar-layout">
      <section>
      <div className="month-nav">
        <button aria-label="Previous month" onClick={() => shift(-1)}>
          ‹
        </button>
        <h2>{month.toFormat("MMMM yyyy")}</h2>
        <button aria-label="Next month" onClick={() => shift(1)}>
          ›
        </button>
      </div>
      <div className="month-grid">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((s) => (
          <b key={s}>{s}</b>
        ))}
        {Array.from({ length: month.weekday - 1 }, (_, i) => (
          <span key={"blank" + i} />
        ))}
        {Array.from({ length: month.daysInMonth! }, (_, i) => {
          const date = month.set({ day: i + 1 }).toISODate()!,
            list = inMonth.filter((e) => e.day === date);
          return (
            <button
              key={date}
              aria-current={date === DateTime.local().toISODate() ? "date" : undefined}
              aria-label={date + ", " + list.length + " events"}
              aria-pressed={day === date}
              onClick={() => setDay(day === date ? "" : date)}
            >
              <strong>{i + 1}</strong>
              {list.length > 0 && <small>{list.length} {list.length === 1 ? "event" : "events"}</small>}
            </button>
          );
        })}
      </div>
      </section>
      <section className="agenda">
      <h2>
        {day ? "Events on " + day : "Upcoming events"}{" "}
        {day && <button onClick={() => setDay("")}>Show upcoming</button>}
      </h2>
      {!upcoming.length ? (
        <p>No published events for this selection.</p>
      ) : (
        <ul className="calendar-events">
          {upcoming.map((e) => (
            <li key={e.id + e.day}>
              <time>{e.day}</time>
              <b>{e.market}</b>
              <span>{e.label}</span>
            </li>
          ))}
        </ul>
      )}
      </section>
      </div>
      <details className="coverage">
        <summary>
          Calendar coverage · {unknown.length} unverified or incomplete
        </summary>
        {unknown.map((m) => (
          <p key={m.id}>
            {m.name} · {m.exchange} —{" "}
            {!m.sessions.length
              ? "Unknown schedule"
              : !m.calendarRange
                ? "Holiday coverage dates unverified"
                : m.calendarRange[1] < today
                  ? "Schedule expired " + m.calendarRange[1]
                  : "Published range " + m.calendarRange.join(" to ")}
          </p>
        ))}
      </details>
    </Page>
  );
}
