import { useState, useEffect, useRef, useMemo } from "react";
import { SaveMarket } from "./AccountControls";
import {usePreferences} from "./preferences";
import { loadSession, useAccount } from "./account";
import { Search, X, Clock3, ArrowLeft, Globe2, CalendarDays, ChevronRight, ListFilter } from "lucide-react";
import { regions, type Market, type Point } from "../../shared/types";
import { countries, countryByIso, countryMatches } from "./countries";
import { useStore, matches, type Filter } from "./state";
import { direction, signed, number, shortDate, countdown, flagCode, shortName } from "./format";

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
export function Sparkline({ points, change }: { points: Point[]; change: number }) {
  if (points.length < 2) return <div className="chart-empty">Intraday observations pending</div>;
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
      className={"spark " + direction(change)}
      role="img"
      aria-label={
        "Session index level from " + number(points[0].v) + " to " + number(points.at(-1)!.v)
      }
    >
      {[8, 43, 78].map((y) => (
        <path key={y} d={"M0 " + y + " H318"} className="chart-grid" />
      ))}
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
function Details({ m, now, title }: { m: Market; now: number; title: string }) {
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
        if (!abort.signal.aborted && v.sessionDate === q?.sessionDate) setPoints(v.points);
      })
      .catch(() => {});
    return () => abort.abort();
  }, [m.id, q?.asOf, q?.sessionDate]);
  const timezone=usePreferences(p=>p.timezone);
  const local = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: timezone==="exchange"?m.timezone:timezone==="UTC"?"UTC":undefined,
    timeZoneName: "short",
  });
  return (
    <div className="detail-shell">
      <div className="panel-head">
        <button className="back" ref={back} onClick={close}>
          <ArrowLeft size={16} />
          {title}
        </button>
        <button className="icon" onClick={close} aria-label="Close market details">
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
        {q ? (
          <>
            <div className="price">
              <strong>{number(q?.level)}</strong>
              <span className={direction(q.percent)}>
                {q ? signed(q.change) + " (" + signed(q.percent) + "%)" : "Quote pending"}
              </span>
            </div>
            {q.frequency !== "eod" && (
              <>
                <div className="chart-meta">
                  <span>{m.status === "LIVE" ? "Current session" : "Last session"}</span>
                  <span>{q ? shortDate(q.sessionDate) : "—"}</span>
                </div>
                <Sparkline points={points} change={q.percent} />
              </>
            )}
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
          </>
        ) : (
          <p className="detail-source">
            {m.feedAvailable
              ? m.feedIssue || "Waiting for the first quote."
              : "No quote feed is connected for this market."}
          </p>
        )}
        <div className="detail-time">
          <Clock3 size={14} />
          <span>{timezone==="exchange"?"Exchange time":timezone==="UTC"?"UTC":"Device time"}</span>
          <b>{local.format(now)}</b>
        </div>
        {q && (
          <>
            <div className="detail-time">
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
              {q.frequency === "eod"
                ? "Daily close"
                : q?.delayed
                  ? "Delayed quote"
                  : q?.source === "Development fixture"
                    ? "Demo data"
                    : "Provider feed"}
            </div>
          </>
        )}
        {m.source && (
          <a className="exchange-link" href={m.source} target="_blank" rel="noreferrer">
            Exchange information ↗
          </a>
        )}
        {q && m.feedIssue && <p className="detail-issue">Stale data · {m.feedIssue}</p>}
      </div>
    </div>
  );
}
type Tab = "Directory" | "Watchlist" | "Movers";
const tabNames: Tab[] = ["Directory", "Watchlist", "Movers"];
const magnitude = (m: Market) => (m.quote ? Math.abs(m.quote.percent) : -1);
function byMove(a: Market, b: Market) {
  return magnitude(b) - magnitude(a) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
}

type ListingRow = {
  key: string;
  name: string;
  flag: string;
  market?: Market;
  group?: Market[];
  nested?: boolean;
};
function ListingTable({
  rows,
  onGroup,
  expanded,
  lastClose,
  live,
  now,
}: {
  rows: ListingRow[];
  onGroup: (iso: string) => void;
  expanded: string | null;
  lastClose: boolean;
  live: boolean;
  now: number;
}) {
  const s = useStore();
  return (
    <table className={"list-table" + (live ? " live-table" : "")}>
      <colgroup>
        <col className="country-col" />
        <col />
        <col className="level-col" />
        <col className="change-col" />
      </colgroup>
      <thead>
        <tr>
          <th scope="col">Country</th>
          <th scope="col">{live ? "Session closes" : "Index / exchange"}</th>
          <th scope="col" className="num">
            {lastClose ? "Last close" : "Last"}
          </th>
          <th scope="col" className="num" title="Percentage change from previous close">
            Change %
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ key, name, flag, market: m, group, nested }) => {
          const open = () => (group ? onGroup(key) : m ? s.select(m.id) : s.selectCountry(key));
          const quote = m?.quote;
          return (
            <tr key={key} className={"country-row" + (nested ? " nested" : "")} onClick={open}>
              <th scope="row">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    open();
                  }}
                  aria-label={nested && m ? name + ", " + m.indexName : undefined}
                  aria-expanded={group ? expanded === key : undefined}
                  title={name}
                >
                  {flag && <img className="row-flag" alt="" src={"/flags/" + flag + ".svg"} />}
                  <span className={nested && m ? "wide-name" : undefined}>{name}</span>
                  {nested && m && <span className="compact-name">{shortName(m)}</span>}
                  {group && <ChevronRight size={12} className={expanded === key ? "turned" : ""} />}
                </button>
              </th>
              <td
                title={
                  m
                    ? m.indexName +
                      " · " +
                      m.exchange +
                      (group ? " · " + group.length + " listings" : "")
                    : undefined
                }
              >
                {m
                  ? live
                    ? countdown(m, now).replace("Closes in ", "In ")
                    : shortName(m) + (group ? " (+" + (group.length - 1) + ")" : "")
                  : "Untracked"}
              </td>
              <td className="num">{number(quote?.level)}</td>
              <td className={"num " + (quote ? direction(quote.percent) : "")}>
                {quote ? signed(quote.percent) + "%" : "—"}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export function Directory({ now, lastClose }: { now: number; lastClose: boolean }) {
  const s = useStore(),
    session = useAccount((a) => a.session);
  const [tab, setTab] = useState<Tab>("Directory"),
    [untracked, setUntracked] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(Boolean(s.region || s.filter !== "All"));
  const filterCount = Number(Boolean(s.region)) + Number(s.filter !== "All") + Number(untracked);
  const [sessionError, setSessionError] = useState(false);
  const selected = s.markets.find((m) =>
    s.selected ? m.id === s.selected : m.country === s.untrackedCountry,
  );
  const details = Boolean(selected || s.untrackedCountry);
  const tabs = useRef<HTMLDivElement>(null);
  useEffect(
    () =>
      useStore.subscribe((next, prev) => {
        if (next.overviewSeq !== prev.overviewSeq) {
          setTab("Directory");
          if (next.filter === "Live") setFiltersOpen(true);
        }
      }),
    [],
  );
  useEffect(() => {
    if (tab !== "Watchlist" || session) return;
    let active = true;
    loadSession().catch(() => {
      if (active) setSessionError(true);
    });
    return () => {
      active = false;
    };
  }, [tab, session]);
  const changeTab = (next: Tab) => {
    setTab(next);
    if (details) s.select(null, false);
  };
  const { groups, places } = useMemo(() => {
    const groups = new Map<string, Market[]>();
    for (const m of s.markets.filter((m) => matches(m, s)).sort(byMove)) {
      const group = groups.get(m.country);
      if (group) group.push(m);
      else groups.set(m.country, [m]);
    }
    const tracked = new Set(s.markets.map((m) => m.country));
    const places = countries
      .filter(
        (c) =>
          groups.has(c.iso) ||
          (untracked &&
            s.filter === "All" &&
            !tracked.has(c.iso) &&
            (!s.region || c.region === s.region) &&
            countryMatches(c.iso, s.search)),
      )
      .sort((a, b) => {
        const left = groups.get(a.iso)?.[0],
          right = groups.get(b.iso)?.[0];
        return (
          Number(Boolean(right)) - Number(Boolean(left)) ||
          (left && right ? magnitude(right) - magnitude(left) : 0) ||
          a.name.localeCompare(b.name)
        );
      });
    return { groups, places };
  }, [s.markets, s.search, s.region, s.filter, untracked]);
  const marketRow = (m: Market): ListingRow => ({
    key: m.id,
    name: countryByIso.get(m.country)?.name ?? m.name,
    flag: flagCode[m.country],
    market: m,
  });
  const rows: ListingRow[] = [];
  if (tab === "Directory") {
    for (const c of places) {
      const group = groups.get(c.iso);
      rows.push({
        key: c.iso,
        name: c.name,
        flag: c.alpha2.toLowerCase(),
        market: group?.[0],
        group: group && group.length > 1 ? group : undefined,
      });
      if (group && group.length > 1 && expanded === c.iso)
        rows.push(...group.map((m) => ({ ...marketRow(m), nested: true })));
    }
  } else {
    const list =
      tab === "Watchlist"
        ? s.markets.filter((m) => session?.user?.saved.includes(m.id))
        : s.markets.filter((m) => m.quote && m.quote.percent !== 0);
    rows.push(...list.sort(byMove).map(marketRow));
  }
  const openGroup = (iso: string) => {
    setExpanded(expanded === iso ? null : iso);
    if (expanded !== iso) s.focusCountry(iso);
  };
  const next =
    s.filter === "Live" && !s.search && !s.region
      ? s.markets
          .filter((m) => m.nextOpen && Date.parse(m.nextOpen) > now)
          .sort((a, b) => Date.parse(a.nextOpen!) - Date.parse(b.nextOpen!))[0]
      : undefined;
  return (
    <section
      className={"directory" + (details ? " has-detail" : "")}
      id="market-directory"
      aria-label="Markets panel"
    >
      <div className="panel-tabs" role="tablist" aria-label="Market views" ref={tabs}>
        {tabNames.map((name, i) => (
          <button
            key={name}
            id={"tab-" + name}
            role="tab"
            aria-selected={tab === name}
            tabIndex={tab === name ? 0 : -1}
            aria-controls="market-view"
            onClick={() => changeTab(name)}
            onKeyDown={(e) => {
              const next =
                e.key === "ArrowRight"
                  ? (i + 1) % 3
                  : e.key === "ArrowLeft"
                    ? (i + 2) % 3
                    : e.key === "Home"
                      ? 0
                      : e.key === "End"
                        ? 2
                        : -1;
              if (next < 0) return;
              e.preventDefault();
              changeTab(tabNames[next]);
              tabs.current?.querySelectorAll("button")[next].focus();
            }}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="tab-body" role="tabpanel" id="market-view" aria-labelledby={"tab-" + tab}>
        {selected ? (
          <Details key={selected.id} m={selected} now={now} title={tab} />
        ) : s.untrackedCountry ? (
          <div className="detail-content">
            <button className="back" onClick={() => s.select(null, false)}>
              <ArrowLeft size={15} />
              {tab}
            </button>
            <h2>{countryByIso.get(s.untrackedCountry)?.name}</h2>
            <p>No stock market listing is tracked here.</p>
          </div>
        ) : (
          <>
            {tab === "Directory" && (
              <div className="directory-controls">
                <div className="search-line">
                  <label className="search-box">
                    <Search size={15} />
                    <input
                      aria-label="Search markets"
                      placeholder="Search country, index or exchange"
                      value={s.search}
                      onChange={(e) => s.setSearch(e.target.value)}
                    />
                    {s.search && (
                      <button aria-label="Clear search" onClick={() => s.setSearch("")}>
                        <X size={13} />
                      </button>
                    )}
                  </label>
                  <button className="filter-trigger" aria-controls="directory-filters" aria-expanded={filtersOpen} onClick={() => setFiltersOpen(!filtersOpen)}>
                    <ListFilter size={16} /> Filters{filterCount > 0 && " (" + filterCount + ")"}
                  </button>
                </div>
                <div className="filters" id="directory-filters" hidden={!filtersOpen}>
                  <select
                    aria-label="Filter by region"
                    value={s.region || ""}
                    onChange={(e) => s.setRegion(regions.find((r) => r === e.target.value) ?? null)}
                  >
                    <option value="">All regions</option>
                    {regions.map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                  <div className="segments" aria-label="Market status filter">
                    {(["All", "Live", "Closed"] as Filter[]).map((f) => (
                      <button key={f} aria-pressed={s.filter === f} onClick={() => s.setFilter(f)}>
                        {f}
                      </button>
                    ))}
                  </div>
                  <label className="untracked-toggle">
                    <input
                      type="checkbox"
                      checked={untracked}
                      onChange={(e) => setUntracked(e.target.checked)}
                    />{" "}
                    Show untracked
                  </label>
                </div>
              </div>
            )}
            {tab === "Movers" && (
              <p className="panel-note">
                Largest absolute {lastClose ? "last-close" : "reported"} changes first
              </p>
            )}
            <div className="directory-list" tabIndex={0} aria-label={tab + " results"}>
              {rows.length > 0 ? (
                <ListingTable
                  rows={rows}
                  expanded={expanded}
                  onGroup={openGroup}
                  lastClose={lastClose}
                  live={tab === "Directory" && s.filter === "Live"}
                  now={now}
                />
              ) : (
                <div className="empty">
                  {tab === "Watchlist" ? (
                    <>
                      <h3>
                        {session?.user?.saved.length
                          ? "Saved market data unavailable"
                          : session?.user
                            ? "Your watchlist is empty"
                            : "Personal watchlist"}
                      </h3>
                      <p>
                        {session?.user?.saved.length
                          ? "The current market snapshot contains no matching saved listings."
                          : session?.user
                            ? "Open a market and choose Save to watchlist."
                            : session?.enabled
                              ? "Sign in to see your saved markets."
                              : session
                                ? "Accounts are unavailable on this server."
                                : sessionError
                                  ? "The account service could not be reached."
                                  : "Checking your session…"}
                      </p>
                      {session?.enabled && !session.user && <a href="/login/">Sign in</a>}
                      {sessionError && !session && (
                        <button
                          onClick={() => {
                            setSessionError(false);
                            void loadSession().catch(() => setSessionError(true));
                          }}
                        >
                          Retry
                        </button>
                      )}
                    </>
                  ) : (
                    <>
                      <h3>
                        {!s.markets.length
                          ? "Waiting for market data"
                          : tab === "Movers"
                            ? "No price moves available"
                            : next
                              ? "No tracked sessions are open now"
                              : "No matching markets"}
                      </h3>
                      <p>
                        {!s.markets.length
                          ? "The market feed has not supplied a snapshot yet."
                          : tab === "Movers"
                            ? "A reported non-zero price change is required to rank a market."
                            : next
                              ? "The next scheduled session is shown below."
                              : "Change the filters or include untracked countries to widen the search."}
                      </p>
                      {next && (
                        <button onClick={() => s.select(next.id)}>
                          {next.exchange} · {countdown(next, now)}
                        </button>
                      )}
                      {tab === "Directory" && s.markets.length > 0 && (
                        <button onClick={() => s.showCountries("All")}>Reset filters</button>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
            <div className="list-foot">
              <span>
                {tab === "Directory"
                  ? places.length + " countries & areas"
                  : rows.length + " indices"}
              </span>
              <span>
                {tab === "Directory"
                  ? "Largest moves first"
                  : lastClose
                    ? "Last close"
                    : "Latest quote"}
              </span>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
