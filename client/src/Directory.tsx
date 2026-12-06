import { useState, useEffect, useRef, useMemo } from "react";
import { SaveMarket } from "./AccountControls";
import { motion, useReducedMotion } from "framer-motion";
import {
  ListFilter,
  Search,
  X,
  Clock3,
  ArrowLeft,
  Globe2,
  List,
  CalendarDays,
  ChevronRight,
  Radio,
} from "lucide-react";
import { regions, type Market, type Point } from "../../shared/types";
import { countries, countryByIso, countryMatches } from "./countries";
import { useStore, matches, type Filter } from "./state";
import {
  signed,
  number,
  shortDate,
  countdown,
  flagCode,
  shortName,
} from "./format";

export function Flag({ m }: { m: Market }) {
  return (
    <span className="flag">
      {flagCode[m.country] ? (
        <img src={"/flags/" + flagCode[m.country] + ".svg"} alt="" />
      ) : (
        <Globe2 size={16} />
      )}
    </span>
  );
}
export function Badge({ m }: { m: Market }) {
  return (
    <span className={"status-badge " + (m.status === "LIVE" ? "live" : "")}>
      <i />
      {m.status === "UNKNOWN" ? "Hours unknown" : m.status}
    </span>
  );
}
function Sparkline({ points, up }: { points: Point[]; up: boolean }) {
  if (points.length < 2)
    return <div className="chart-empty">Intraday observations pending</div>;
  const lo = Math.min(...points.map((p) => p.v)),
    hi = Math.max(...points.map((p) => p.v)),
    first = points[0].t,
    range = points.at(-1)!.t - first;
  const path = points
    .map(
      (p, i) =>
        (i ? "L" : "M") +
        (((p.t - first) / Math.max(1, range)) * 312 + 3).toFixed(2) +
        "," +
        (hi === lo ? 42 : 78 - ((p.v - lo) / (hi - lo)) * 70).toFixed(2),
    )
    .join(" ");
  return (
    <svg
      viewBox="0 0 318 88"
      preserveAspectRatio="none"
      className={"spark " + (up ? "up" : "down")}
      role="img"
      aria-label={
        "Session index level from " +
        number(points[0].v) +
        " to " +
        number(points.at(-1)!.v)
      }
    >
      <defs>
        <linearGradient id="trace" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".22" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[8, 43, 78].map((y) => (
        <path key={y} d={"M0 " + y + " H318"} className="chart-grid" />
      ))}
      <path d={path + " L315,88 L3,88 Z"} fill="url(#trace)" />
      <path
        d={path}
        stroke="currentColor"
        strokeWidth="1.65"
        vectorEffect="non-scaling-stroke"
        fill="none"
      />
    </svg>
  );
}
function Details({ m, now }: { m: Market; now: number }) {
  const filter = useStore(s => s.filter);
  const title = filter === "Live" ? "Live countries" : filter === "Closed" ? "Closed markets" : "All countries & areas";
  const [points, setPoints] = useState<Point[]>([]),
    q = m.quote;
  const close = () => useStore.getState().select(null, false);
  const back = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    back.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  useEffect(() => {
    const abort = new AbortController();
    setPoints([]);
    if (!q || q.frequency === "eod") return;
    fetch("/api/markets/" + m.id + "/intraday", { signal: abort.signal })
      .then((r) => r.json())
      .then((v) => {
        if (!abort.signal.aborted && v.sessionDate === q?.sessionDate)
          setPoints(v.points);
      })
      .catch(() => {});
    return () => abort.abort();
  }, [m.id, q?.asOf, q?.sessionDate]);
  const local = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: m.timezone,
    timeZoneName: "short",
  });
  return (
    <div className="detail-shell">
      <div className="panel-head">
        <button className="back" ref={back} onClick={close}>
          <ArrowLeft size={16} />
          {title}
        </button>
        <button
          className="icon"
          onClick={close}
          aria-label="Close market details"
        >
          <X size={17} />
        </button>
      </div>
      <div className="detail-content">
        <div className="detail-heading">
          <Flag m={m} />
          <div>
            <h2>{m.indexName === "Equity listings" ? m.exchange : m.indexName}</h2>
            <p>
              {m.name} · {m.exchange}
            </p>
          </div>
        </div>
        <SaveMarket key={m.id} id={m.id} />
        <div className="detail-status">
          <Badge m={m} />
          <span>{countdown(m, now)}</span>
        </div>
        {q ? <>
        <div className="price">
          <strong>{number(q?.level)}</strong>
          <span className={q && q.percent < 0 ? "down" : "up"}>
            {q
              ? signed(q.change) + " (" + signed(q.percent) + "%)"
              : "Quote pending"}
          </span>
        </div>
        {q.frequency !== "eod" && <>
        <div className="chart-meta">
          <span>
            {m.status === "LIVE" ? "Current session" : "Last session"}
          </span>
          <span>{q ? shortDate(q.sessionDate) : "—"}</span>
        </div>
        <Sparkline points={points} up={(q?.percent ?? 0) >= 0} />
        </>}
        <dl className="detail-numbers">
          {[
            ["Open", q?.open],
            ["High", q?.high],
            ["Low", q?.low],
            ["Previous close", q?.previousClose],
          ].map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{number(v as number | null)}</dd>
            </div>
          ))}
        </dl>
        </> : <p className="detail-source">{m.feedAvailable ? (m.feedIssue || "Waiting for the first quote.") : "No quote feed is connected for this market."}</p>}
        <div className="detail-time">
          <Clock3 size={14} />
          <span>Exchange time</span>
          <b>{local.format(now)}</b>
        </div>
        {q && <><div className="detail-time">
          <CalendarDays size={14} />
          <span>Data as of</span>
          <b>
            {q
              ? shortDate(q.sessionDate) +
                (q.frequency === "eod" ? "" : " · " + local.format(new Date(q.asOf)))
              : "Pending"}
          </b>
        </div>
        <div className="detail-source">
          {q?.source || "Waiting for provider"} ·{" "}
          {q.frequency === "eod" ? "Daily close" : q?.delayed
            ? "Delayed quote"
            : q?.source === "Development fixture"
              ? "Demo data"
              : "Provider feed"}
        </div>
        </>}
        {m.source && <a className="exchange-link" href={m.source} target="_blank" rel="noreferrer">Exchange information ↗</a>}
        {q && m.feedIssue && (
          <p className="detail-issue">Stale data · {m.feedIssue}</p>
        )}
      </div>
    </div>
  );
}
function CountryRows({ rows, marketsByCountry, now, filter, loaded }: {
  rows: typeof countries;
  marketsByCountry: Map<string, Market[]>;
  now: number;
  filter: Filter;
  loaded: boolean;
}) {
  const { select, selectCountry, focusCountry } = useStore();
  return rows.map(country => {
    const markets = marketsByCountry.get(country.iso) ?? [];
    const first = markets[0];
    const label = <>
      <span className="flag">{country.alpha2
        ? <img src={"/flags/" + country.alpha2.toLowerCase() + ".svg"} alt="" loading="lazy" />
        : <Globe2 size={16} />}</span>
      <span className="market-name"><b>{country.name}</b><small>
        {markets.length > 1 ? markets.length + (filter === "Live" ? " open listings" : " listings")
          : first ? (filter === "Live" || first.indexName.startsWith("Equity listings") ? first.exchange : first.indexName)
          : loaded ? "No tracked listing" : "Market coverage pending"}
      </small></span>
      {markets.length === 1 && (filter === "Live"
        ? <span className="close-time">{countdown(first, now)}</span>
        : <span className="market-value">
            {first.quote && <b className={first.quote.percent < 0 ? "down" : "up"}>{signed(first.quote.percent)}%</b>}
            <Badge m={first} />
          </span>)}
      <ChevronRight size={15} aria-hidden="true" />
    </>;
    return markets.length <= 1 ? (
      <button key={country.iso} className="country-row" onClick={() => first ? select(first.id) : selectCountry(country.iso)}>{label}</button>
    ) : (
      <details className="country-group" key={country.iso}>
        <summary className="country-row" onClick={event => {
          if (!event.currentTarget.parentElement?.hasAttribute("open")) focusCountry(country.iso);
        }}>{label}</summary>
        {markets.map(m => <button key={m.id} className="country-listing" onClick={() => select(m.id)}>
          <span><b>{shortName(m)}</b><small>{m.exchange}</small></span><small>{countdown(m, now)}</small>
        </button>)}
      </details>
    );
  });
}
export function Directory({ now }: { now: number }) {
  const s = useStore(),
    selected = s.markets.find((m) => s.selected ? m.id === s.selected : m.country === s.untrackedCountry),
    [regionsOpen, setRegionsOpen] = useState(false),
    reduce = useReducedMotion();
  const { base, grouped, rows, totals } = useMemo(() => {
    const base = s.markets.filter(m => matches(m, { ...s, filter: "All" }));
    const matching = new Set(base.map(m => m.country));
    const all = countries.filter(c => matching.has(c.iso) || ((!s.region || c.region === s.region) && countryMatches(c.iso, s.search)));
    const grouped = new Map<string, Market[]>();
    for (const m of base) {
      if (s.filter === "Live" && m.status !== "LIVE") continue;
      if (s.filter === "Closed" && (m.status === "LIVE" || m.status === "UNKNOWN")) continue;
      const group = grouped.get(m.country);
      if (group) group.push(m);
      else grouped.set(m.country, [m]);
    }
    const totals = [all.length, new Set(base.filter(m => m.status === "LIVE").map(m => m.country)).size,
      new Set(base.filter(m => m.status !== "LIVE" && m.status !== "UNKNOWN").map(m => m.country)).size];
    return { base, grouped, rows: s.filter === "All" ? all : all.filter(c => grouped.has(c.iso)), totals };
  }, [s.markets, s.filter, s.region, s.search]);
  const liveView = s.filter === "Live";
  const title = liveView ? "Live countries" : s.filter === "Closed" ? "Closed markets" : "All countries & areas";
  const nextOpening = liveView && !totals[1] && !s.search && !s.region
    ? base.filter(m => m.status !== "UNKNOWN" && m.nextOpen && Date.parse(m.nextOpen) > now)
        .sort((a, b) => Date.parse(a.nextOpen!) - Date.parse(b.nextOpen!))[0]
    : undefined;
  return (
    <section
      className={"panel directory " + (selected || s.untrackedCountry ? "has-detail" : "")}
      aria-label="Market directory"
      id="market-directory" tabIndex={-1}
    >
      {s.untrackedCountry && !selected ? (
        <div className="detail-shell">
          <div className="panel-head">
            <button className="back" onClick={() => s.select(null, false)}>
              <ArrowLeft size={16} /> {title}
            </button>
            <button className="icon" aria-label="Close market details" onClick={() => s.select(null, false)}><X size={17} /></button>
          </div>
          <div className="detail-content"><div className="detail-heading"><div>
            <h2>{countryByIso.get(s.untrackedCountry)?.name}</h2><p>{s.markets.length ? "No stock market listing is tracked here." : "Market coverage is pending."}</p>
          </div></div></div>
        </div>
      ) : selected ? (
        <motion.div
          key={selected.id}
          initial={{ opacity: reduce ? 1 : 0.6 }}
          animate={{ opacity: 1 }}
        >
          <Details m={selected} now={now} />
        </motion.div>
      ) : (
        <>
          <div className="panel-head">
            <div className="head-title">
              {liveView ? <Radio /> : <List />}
              <h2>{title}</h2>
            </div>
            <span className="count-chip">{rows.length}</span>
          </div>
          <div className="directory-controls">
            <div className="search-line">
              <label className="search-box">
                <Search size={16} />
                <input
                  aria-label="Search markets"
                  placeholder="Search country or index"
                  value={s.search}
                  onChange={(e) => s.setSearch(e.target.value)}
                />
                {s.search && (
                  <button
                    aria-label="Clear search"
                    onClick={() => s.setSearch("")}
                  >
                    <X size={14} />
                  </button>
                )}
              </label>
              <button
                className={
                  "region-button " + (s.region || regionsOpen ? "active" : "")
                }
                title="Filter by region"
                aria-label="Filter by region"
                aria-expanded={regionsOpen}
                onClick={() => setRegionsOpen(!regionsOpen)}
              >
                <ListFilter size={17} />
              </button>
            </div>
            {regionsOpen && (
              <div className="region-chips">
                <button
                  className={!s.region ? "on" : ""}
                  onClick={() => s.setRegion(null)}
                >
                  All regions
                </button>
                {regions.map((r) => (
                  <button
                    key={r}
                    className={s.region === r ? "on" : ""}
                    onClick={() => s.setRegion(s.region === r ? null : r)}
                  >
                    {r}
                  </button>
                ))}
              </div>
            )}
            {s.region && !regionsOpen && (
              <button className="region-tag" onClick={() => s.setRegion(null)}>
                {s.region}
                <X size={11} />
              </button>
            )}
            <div className="tabs" aria-label="Market status filter">
              {(["All", "Live", "Closed"] as Filter[]).map((f, i) => (
                <button
                  className={s.filter === f ? "on" : ""}
                  key={f}
                  aria-pressed={s.filter === f}
                  onClick={() => s.setFilter(f)}
                >
                  {f}
                  <small>{totals[i]}</small>
                </button>
              ))}
            </div>
          </div>
          <div
            className="directory-list"
            tabIndex={0}
            aria-label={liveView ? "Countries with open markets" : "Country and territory directory"}
            key={s.filter}
          >
            <CountryRows rows={rows} marketsByCountry={grouped} now={now} filter={s.filter} loaded={Boolean(s.markets.length)} />
            {!rows.length && (
              <div className="empty">
                <Search size={22} />
                <b>
                  {s.markets.length || s.filter === "All"
                    ? liveView && !s.search && !s.region ? "No tracked sessions are open now" : liveView ? "No open markets match these filters" : "No matching countries or markets"
                    : "Connecting to markets…"}
                </b>
                {nextOpening && <button className="next-opening" onClick={() => s.select(nextOpening.id)}>
                  {nextOpening.name} · {countdown(nextOpening, now)}
                </button>}
                {(s.markets.length > 0 || s.filter === "All") && (
                  <button
                    onClick={() => {
                      s.setSearch("");
                      s.setRegion(null);
                      if (!liveView || (!s.search && !s.region)) s.setFilter("All");
                    }}
                  >
                    {liveView && !s.search && !s.region ? "Browse all countries" : "Clear filters"}
                  </button>
                )}
              </div>
            )}
          </div>
          <div className="list-foot">
            <span>{rows.length} {rows.length === 1 ? "place" : "places"}</span>
            <span>
              {s.filter === "All" ? grouped.size + " with market records" : "Exchange hours"}
            </span>
          </div>
        </>
      )}
    </section>
  );
}
