import { useState, useEffect } from "react";
import {
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { useStore, matches } from "./state";
import { shortName } from "./format";
import { Flag } from "./Directory";
export function Timeline({ now, collapsed, toggle }: { now: number; collapsed: boolean; toggle: () => void }) {
  const s = useStore(),
    [all, setAll] = useState(false),
    [offset, setOffset] = useState(0),
    [custom, setCustom] = useState<Record<string, [number, number][]> | null>(
      null,
    ),
    [error, setError] = useState(false);
  const day = new Date(now + offset * 86400000),
    date = day.toISOString().slice(0, 10);
  useEffect(() => {
    if (!offset) return;
    const abort = new AbortController();
    setCustom(null);
    setError(false);
    fetch("/api/timeline?date=" + date, { signal: abort.signal })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((v) => {
        if (!abort.signal.aborted) setCustom(v.sessions);
      })
      .catch(() => {
        if (!abort.signal.aborted) setError(true);
      });
    return () => abort.abort();
  }, [date, offset]);
  const rows = s.markets.filter((m) => matches(m, s)),
    sessions = (m: (typeof rows)[number]) =>
      offset ? custom?.[m.id] || [] : m.timeline;
  const ordered = [...rows].sort(
    (a, b) =>
      Number(!sessions(a).length) - Number(!sessions(b).length) ||
      (sessions(a)[0]?.[0] ?? 1440) - (sessions(b)[0]?.[0] ?? 1440),
  );
  const shown = all ? ordered : ordered.slice(0, 5),
    pct = ((now % 86400000) / 86400000) * 100;
  const hh = (n: number) =>
    String(Math.floor(n / 60)).padStart(2, "0") +
    ":" +
    String(Math.round(n % 60)).padStart(2, "0");
  return (
    <section id="timeline" className="panel timeline">
      <div className="panel-head">
        <div className="head-title">
          <h2><button onClick={toggle} aria-controls="session-rows" aria-expanded={!collapsed}>{collapsed ? <ChevronUp size={15}/> : <ChevronDown size={15}/>}Session timeline</button></h2>
        </div>
        <div className="timeline-date" hidden={collapsed}>
          <button
            aria-label="Previous timeline day"
            className="icon"
            onClick={() => setOffset(offset - 1)}
          >
            <ChevronLeft size={15} />
          </button>
          <button title="Return to today" onClick={() => setOffset(0)}>
            {offset === 0
              ? "Today"
              : day.toLocaleDateString("en-GB", {
                  day: "numeric",
                  month: "short",
                  timeZone: "UTC",
                })}{" "}
            <small>UTC</small>
          </button>
          <button
            aria-label="Next timeline day"
            className="icon"
            onClick={() => setOffset(offset + 1)}
          >
            <ChevronRight size={15} />
          </button>
        </div>
      </div>
      <div className="timeline-body" id="session-rows" hidden={collapsed}>
        <div className="timeline-axis">
          <span>Exchange / index</span>
          <div>
            {[
              "00:00",
              "04:00",
              "08:00",
              "12:00",
              "16:00",
              "20:00",
              "24:00",
            ].map((t) => (
              <small key={t}>{t}</small>
            ))}
          </div>
        </div>
        <div className="lanes">
          {shown.map((m) => (
            <button
              className="lane-row"
              key={m.id}
              onClick={() => {
                s.select(m.id);
                document
                  .getElementById("overview")
                  ?.scrollIntoView({ behavior: "instant" });
              }}
            >
              <span>
                <Flag m={m} />
                {shortName(m)}
              </span>
              <span className="track">
                {sessions(m).length ? (
                  sessions(m).map(([a, b], i) => (
                    <i
                      key={i}
                      title={hh(a) + "–" + hh(b) + " UTC"}
                      style={{
                        left: a / 14.4 + "%",
                        width: (b - a) / 14.4 + "%",
                      }}
                      className={
                        offset === 0 && m.status === "LIVE" ? "live" : ""
                      }
                    />
                  ))
                ) : (
                  <small>
                    {offset && !custom
                      ? error
                        ? "Unavailable"
                        : "Loading…"
                      : m.status === "UNKNOWN" ? "Hours unknown" : "No session"}
                  </small>
                )}
              </span>
            </button>
          ))}
          {offset === 0 && shown.length > 0 && (
            <div className="now-track">
              <i style={{ left: pct + "%" }}>
                <b>Now</b>
              </i>
            </div>
          )}
        </div>
        {!shown.length && (
          <p className="muted">No exchanges match the active filters.</p>
        )}
      </div>
      <div className="timeline-foot" hidden={collapsed}>
        <span>
          <i />
          Scheduled session
        </span>
        {rows.length > 5 && (
          <button onClick={() => setAll(!all)}>
            {all ? "Show fewer" : "Show all " + rows.length + " indices"}
            {all ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
        )}
      </div>
    </section>
  );
}
