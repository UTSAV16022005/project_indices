import { useState, useEffect, useRef, useMemo } from "react";
import { SaveMarket } from "./SaveMarket";
import {usePreferences} from "./preferences";
import { marketUrl } from "./urls";
import { useLists } from "./watchlists";
import { MarketChart } from "./MarketChart";
import { ArrowDown, ArrowUp, ArrowUpDown, Search, Link2, ChartNoAxesCombined, X, Clock3, ArrowLeft, Globe2, CalendarDays, ChevronRight, ListFilter } from "lucide-react";
import { regions, type Market, type Point } from "../../shared/types";
import { countries, countryByIso, countryMatches } from "./countries";
import { useStore, matches, type Filter } from "./state";
import { direction, signed, number, shortDate, countdown, flagCode, shortName } from "./format";

import { ChangePill, SessionBadge } from "./MarketMarks";
import { regionStyle } from "./marketVisual";
import { WeeklyTrend } from "./WeeklyTrend";
import { useMarketPeriod } from "./MarketPeriod";
import { Maximize2, Minimize2 } from "lucide-react";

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
  return <SessionBadge status={m.status} />;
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
  const q = m.quote;
  const peers = useStore(s => s.markets).filter(other => other.country === m.country);
  const [copied, setCopied] = useState(false);
  const [link, setLink] = useState("");
  async function share() {
    const url = location.origin + marketUrl(m.id);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setLink(url);
    }
  }
  const close = () => useStore.getState().select(null, false);
  const back = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    back.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector("dialog[open], .globe-card[data-expanded]")) close();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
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
      <div className="detail-content" tabIndex={0} aria-label="Market details">
        <div className="detail-heading">
          <Flag m={m} />
          <div>
            <h2>{m.indexName === "Equity listings" ? m.exchange : m.indexName}</h2>
            <p>
              {m.name} · {m.exchange}
            </p>
          </div>
        </div>
        {peers.length > 1 && <div className="peer-switch segments" role="group" aria-label="Indices in this country">
          {peers.map(other => <button key={other.id} aria-pressed={m.id === other.id}
            onClick={() => useStore.getState().select(other.id, false)}>{shortName(other)}</button>)}
        </div>}
        <div className="detail-tools">
          <SaveMarket key={m.id} id={m.id} />
          <a href={"/compare?compare=" + m.id + (m.id === "usa" ? ",jpn" : ",usa")}><ChartNoAxesCombined size={14}/>Compare</a>
          <button onClick={share}><Link2 size={14}/>{copied ? "Copied" : "Copy link"}</button>
        </div>
        {link && <input className="share-url" aria-label="Market link" readOnly value={link} onFocus={e => e.target.select()}/>}
        <div className="detail-status">
          <Badge m={m} />
          <span>{countdown(m, now)}</span>
          {q && <span className="quality-label">{m.quality}</span>}
        </div>
        {q ? (
          <>
            <div className="price">
              <strong>{number(q?.level)}</strong>
              <span className={direction(q.percent)}>
                {q ? signed(q.change) + " (" + signed(q.percent) + "%)" : "Quote pending"}
              </span>
            </div>
            <MarketChart market={m} quote={q} timeZone={local.resolvedOptions().timeZone}/>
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

type ListingRow = {
  key: string;
  name: string;
  flag: string;
  market?: Market;
  group?: Market[];
  nested?: boolean;
};
type Order = { key: "name" | "level" | "percent"; ascending: boolean };

function ListingTable({
  order, onOrder,
  rows,
  onGroup,
  expanded,
  lastClose,
  live,
  now,
}: {
  order: Order | null;
  onOrder?: (next: Order | null) => void;
  rows: ListingRow[];
  onGroup: (iso: string) => void;
  expanded: string | null;
  lastClose: boolean;
  live: boolean;
  now: number;
}) {
  const s = useStore();
  const {metric} = useMarketPeriod();
  function heading(key: Order["key"], label: string) {
    const active = order?.key === key;
    const initial = key === "name";
    const Icon = !active ? ArrowUpDown : order.ascending ? ArrowUp : ArrowDown;
    const next = !active ? {key, ascending:initial}
      : order.ascending === initial ? {key, ascending:!initial} : null;
    return <th scope="col" className={key === "name" ? "" : "num"}
      aria-sort={onOrder && active ? order.ascending ? "ascending" : "descending" : undefined}>
      {onOrder ? <button className="sort-market" aria-label={"Sort by " + label}
        title={next ? "Sort " + (next.ascending ? "ascending" : "descending") : "Restore largest moves first"}
        onClick={() => onOrder(next)}>{label}<Icon size={12} aria-hidden="true"/></button> : label}
    </th>;
  }
  return (
    <table className={"list-table" + (live ? " live-table" : "")}>
      <colgroup>
        <col className="country-col" />
        <col className="week-col" />
        <col className="level-col" />
        <col className="change-col" />
      </colgroup>
      <thead>
        <tr>
          {heading("name", "Market")}
          <th scope="col" className="week-col num" title="Last week of daily closes">1W trend</th>
          {heading("level", lastClose ? "Last close" : "Last")}
          {heading("percent", metric.period === "Day" ? "Day %" : metric.period + " %")}
        </tr>
      </thead>
      <tbody>
        {rows.map(({ key, name, flag, market: m, group, nested }) => {
          const open = () => (group ? onGroup(key) : m ? s.select(m.id) : s.selectCountry(key));
          const quote = m?.quote;
          const value = m && metric.returns.get(m.id);
          const spark = m && <WeeklyTrend id={m.id}/>;
          return (
            <tr key={key} style={regionStyle(m)} data-selected={group && expanded === key || undefined} className={"country-row" + (nested ? " nested" : "")} onClick={open}>
              <th scope="row">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    open();
                  }}
                  aria-label={nested && m ? name + ", " + m.indexName : name}
                  aria-expanded={group ? expanded === key : undefined}
                  title={m ? name + " · " + m.indexName + " · " + m.exchange : name}
                >
                  {flag && <img className="row-flag" alt="" src={"/flags/" + flag + ".svg"} />}
                  <span className={nested && m ? "wide-name" : "row-title"}><span>{name}</span>
                    {!nested && <small className="mobile-index">{m ? live ? countdown(m, now) : shortName(m) + (group ? " +" + (group.length - 1) : "") : "Untracked"}</small>}
                  </span>
                  {nested && m && <span className="compact-name">{shortName(m)}</span>}
                  {group && <ChevronRight size={12} className={expanded === key ? "turned" : ""} />}
                </button>
              </th>
              <td className="week-col num">{m && <WeeklyTrend id={m.id} fallback={<span title="Weekly history unavailable">—</span>}/>}</td>
              <td className="num" title={quote ? [m?.quality, quote.source, quote.sessionDate].join(" · ") : "No reported price"}>
                {m?.quality === "Stale" && <Clock3 size={11} className="stale-clock" aria-label="Stale price"/>}
                {number(quote?.level)}{spark && <span className="compact-week">{spark}</span>}</td>
              <td className={"num day-change " + (value != null ? direction(value) : "")}
                title={value != null ? metric.period + " return" : m?.quality === "Stale" ? "Quote is stale" : quote ? "Historical baseline unavailable" : "No quote"}>
                {value != null ? <ChangePill value={value} /> : m?.quality === "Stale" ? <small>Stale</small> : "—"}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export function Directory({ now, lastClose }: { now: number; lastClose: boolean }) {
  const s = useStore();
  const [large, enlarge] = useState(false);
  useEffect(() => {
    if (s.selected || s.untrackedCountry) enlarge(false);
  }, [s.selected, s.untrackedCountry]);
  useEffect(() => {
    if (!large) return;
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape" && !document.querySelector("dialog[open]")) enlarge(false);
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [large]);
  const {metric} = useMarketPeriod();
  const {magnitude, byMove} = useMemo(() => {
    function magnitude(m: Market) {
      const v = metric.returns.get(m.id);
      return v != null ? Math.abs(v) : m.quote ? -1 : -2;
    }
    function byMove(a: Market, b: Market) {
      return magnitude(b) - magnitude(a) || a.name.localeCompare(b.name);
    }
    return {magnitude, byMove};
  }, [metric]);
  const [tab, setTab] = useState<Tab>("Directory"),
    [untracked, setUntracked] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [order, sort] = useState<Order | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(Boolean(s.region || s.filter !== "All"));
  const filterCount = Number(Boolean(s.region)) + Number(s.filter !== "All") + Number(untracked);
  const lists = useLists();
  const [listId, setListId] = useState("default");
  const list = lists.find(l => l.id === listId) ?? lists[0];
  const selected = s.markets.find((m) =>
    s.selected ? m.id === s.selected : m.country === s.untrackedCountry,
  );
  const details = Boolean(selected || s.untrackedCountry);
  const tabs = useRef<HTMLDivElement>(null);
  const results = useRef<HTMLDivElement>(null);
  useEffect(() => { results.current?.scrollTo(0, 0); }, [s.search, s.region, s.filter, order, listId, tab, metric.period]);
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
        const trackedFirst = Number(Boolean(right)) - Number(Boolean(left));
        if (trackedFirst) return trackedFirst;
        if (order) {
          const sign = order.ascending ? 1 : -1;
          if (order.key === "name") return sign * a.name.localeCompare(b.name);
          const x = order.key === "percent" && left ? metric.returns.get(left.id) : left?.quote?.level;
          const y = order.key === "percent" && right ? metric.returns.get(right.id) : right?.quote?.level;
          if (x == null || y == null) return Number(x == null) - Number(y == null) || a.name.localeCompare(b.name);
          return sign * (x - y) || a.name.localeCompare(b.name);
        }
        return (
          (left && right ? magnitude(right) - magnitude(left) : 0) ||
          a.name.localeCompare(b.name)
        );
      });
    return { groups, places };
  }, [s.markets, s.search, s.region, s.filter, untracked, order, metric, byMove, magnitude]);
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
    const listings = tab === "Watchlist"
      ? list.markets.flatMap(id => s.markets.filter(m => m.id === id))
      : s.markets.filter(m => magnitude(m) > 0).sort(byMove);
    rows.push(...listings.map(marketRow));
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
      data-large={large || undefined}
      id="market-directory"
      aria-label="Markets panel"
    >
      {!details && <button className="expand-directory icon" onClick={() => enlarge(!large)}
        aria-expanded={large} aria-label={large ? "Restore map" : "Expand market list"}
        title={large ? "Restore map" : "Expand market list"}>
        {large ? <Minimize2 size={15}/> : <Maximize2 size={15}/>}
      </button>}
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
                      placeholder="Country or index"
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
            {tab === "Watchlist" && <div className="list-select">
              <select aria-label="Watchlist" value={list.id} onChange={e => setListId(e.target.value)}>
                {lists.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
              <a href="/watchlist">Manage lists</a>
            </div>}
            {tab === "Movers" && (
              <p className="panel-note">
                Largest {metric.period === "Day" ? lastClose ? "last-close" : "daily" : metric.period} moves first · Stale prices excluded
              </p>
            )}
            <div className="directory-list" ref={results} tabIndex={0} aria-label={tab + " results"}>
              {rows.length > 0 ? (
                <ListingTable
                  order={order}
                  onOrder={tab === "Directory" ? next => {
                    sort(next);
                    document.querySelector(".directory-list")?.scrollTo({top:0});
                  } : undefined}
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
                      <h3>{list.markets.length ? "Loading saved markets…" : "Your watchlist is empty"}</h3>
                      <p>{list.markets.length ? "Waiting for matching market data." : "Choose an index in the directory and select Save to watchlist."}</p>
                      <button onClick={() => changeTab("Directory")}>Browse markets</button>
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
                      {!s.markets.length && (s.loadFailed ? <a href="/status">View data status</a> : !s.hasSnapshot && <div className="skeleton" aria-hidden="true"><i/><i/><i/></div>)}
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
                  ? <button onClick={() => {setFiltersOpen(true); setUntracked(!untracked); if (!untracked) s.showCountries("All");}}>{untracked ? "Tracked only" : "All countries & areas"}</button>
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
