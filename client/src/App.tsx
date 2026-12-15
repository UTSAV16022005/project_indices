import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Check, Moon, Settings2, Sun, Search, Clock3, ChevronLeft, ChevronRight } from "lucide-react";
import type { Market } from "../../shared/types";
import { connect, useStore } from "./state";
import { Navigation, SiteLinks, path, pageTitle } from "./Navigation";
import { DataPages } from "./DataPages";
import "./pages.css";
import {bindPreferences,explicitHome} from "./preferences";
import { countdown, direction, number, shortName, signed, flagCode } from "./format";
import { marketSummary } from "./marketSummary";
import { Workspace } from "./Workspace";

import { Brand } from "./Brand";
import { WeeklyFeed, SessionTrend } from "./WeeklyTrend";
import { useResource } from "./Page";
import { majorIndices as priority, type TickerTrends } from "../../shared/ticker";
import { regionStyle } from "./marketVisual";

const Desk = memo(Workspace);
const Tape = memo(function Tape({ lastClose }: { lastClose: boolean }) {
  const markets = useStore((s) => s.markets),
    select = useStore((s) => s.select);
  const rank = (m: Market) => (priority.includes(m.id) ? priority.indexOf(m.id) : priority.length);
  const quoted = markets.filter((m) => m.quote).sort((a, b) => rank(a) - rank(b));
  const { data: trends } = useResource<TickerTrends>("/api/ticker-trends", 60000);
  const tape = useRef<HTMLDivElement>(null);
  const [pageSize, resize] = useState(5);
  const tickers = quoted.slice(0, 10);
  function advance(step: number) {
    const el = tape.current;
    if (!el) return;
    const width = el.clientWidth / pageSize;
    const end = Math.max(0, el.scrollWidth - el.clientWidth);
    const x = el.scrollLeft;
    const left = step > 0 && x >= end - 2 ? 0 : step < 0 && x < 2 ? end : x + step * width;
    el.scrollTo({ left, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }
  useEffect(() => {
    const el = tape.current;
    if (!el) return;
    const watcher = new ResizeObserver(() => {
      const w = el.clientWidth;
      resize(w < 600 ? 2 : Math.max(3, Math.floor(w / 260)));
    });
    watcher.observe(el);
    return () => watcher.disconnect();
  }, []);
  useEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const timer = window.setInterval(() => {
      if (!document.hidden && !reduced.matches && !tape.current?.parentElement?.matches(":hover,:focus-within")) advance(1);
    }, 8500);
    return () => window.clearInterval(timer);
  }, [pageSize]);
  return (
    <div className="market-ribbon">
      {tickers.length > pageSize && <button className="tape-arrow" onClick={() => advance(-1)} aria-label="Previous indices"><ChevronLeft size={16}/></button>}
    <div ref={tape} className="tape" aria-label="Index ticker tape" tabIndex={0}>
      {quoted.length ? (
        tickers.map((m) => (
          <button key={m.id} style={{...regionStyle(m), flexBasis: (100 / Math.min(pageSize, tickers.length))+"%"}} onClick={() => path === "/" ? select(m.id) : location.assign("/?market="+m.id)} title={m.indexName}>
            <b>{flagCode[m.country] && <img src={"/flags/" + flagCode[m.country] + ".svg"} alt=""/>}{shortName(m)} <span className="ticker-country">({m.name})</span><span className="ticker-iso" aria-label={m.name}>({m.country})</span></b>
            {trends?.[m.id]?.sessionDate === m.quote!.sessionDate && <SessionTrend levels={trends[m.id].levels} change={m.quote!.percent} />}
            <span className="ticker-values"><span className="num">{number(m.quote!.level)}</span>
            <span className={"num " + direction(m.quote!.percent)}>
              {signed(m.quote!.percent)}%
            </span></span>
          </button>
        ))
      ) : (
        <span className="ticker-empty">
          {markets.length ? "No index quotes available" : "Loading index quotes…"}
        </span>
      )}
      {lastClose && <span className="sr-only">Last reported prices</span>}
    </div>
    {tickers.length > pageSize && <button className="tape-arrow" onClick={() => advance(1)} aria-label="Next indices"><ChevronRight size={16}/></button>}
    </div>
  );
});

function Settings() {
  const s = useStore();
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!menu.current?.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    window.addEventListener("pointerdown", outside);
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("pointerdown", outside);
      window.removeEventListener("keydown", escape);
    };
  }, [open]);
  return (
    <div className="settings" ref={menu}>
      <button
        className="icon"
        aria-label="Display settings"
        aria-expanded={open}
        title="Display settings"
        ref={trigger}
        onClick={() => setOpen(!open)}
      >
        <Settings2 size={16} />
      </button>
      {open && (
        <div className="popover settings-menu">
          <strong>Display settings</strong>
          {(
            [
              ["ticker", "Show index ticker"],
              ["accessible", "Blue/orange price colours"],
              ["night", "Day / night shadow"],
              ["follow", "Follow the sun"],
              ["rotate", "Idle rotation"],
            ] as const
          ).map(([key, label]) => (
            <button key={key} aria-pressed={s[key]} onClick={() => s.toggle(key)}>
              {label}
              <span className="check">{s[key] && <Check size={13} />}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
const RoutedPages = memo(DataPages);
export function App() {
  const s = useStore(),
    [now, setNow] = useState(Date.now);
  useEffect(bindPreferences,[]);
  const searchButton = useRef<HTMLButtonElement>(null);
  const mounted = useRef(now);
  const minute = Math.floor(now / 60000) * 60000;
  const summary = useMemo(() => marketSummary(s.markets, minute), [s.markets, minute]);
  const marketTitle = s.markets.find((m) => m.id === s.selected)?.indexName;
  useEffect(() => {
    document.title = path === "/" && !marketTitle
      ? "MarketAtlas · Global stock markets and exchange hours"
      : (path === "/" ? marketTitle : pageTitle) + " · MarketAtlas";
  }, [marketTitle]);
  useEffect(() => {
    const cleanup = connect(),
      timer = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      cleanup();
      clearInterval(timer);
    };
  }, []);
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = s.light ? "light" : "dark";
    document.documentElement.dataset.palette = s.accessible ? "accessible" : "standard";
    document
      .querySelector("meta[name=theme-color]")
      ?.setAttribute(
        "content",
        getComputedStyle(document.documentElement).getPropertyValue("--bg").trim(),
      );
  }, [s.light, s.accessible]);
  const stale = !s.connected
    ? Boolean(s.seen || now - mounted.current > 45000)
    : now - s.seen > 45000;
  const issues = s.markets.filter((m) => m.feedIssue && !m.quote).length;
  const staleCount = s.markets.filter((m) => m.quality === "Stale").length;
  return (
    <WeeklyFeed><div className="app-shell"><Navigation searchButton={searchButton}/><div className="terminal" id="overview">
      <header className="topbar">
        <a className="brand" href={explicitHome()} aria-label="MarketAtlas home">
          <Brand />
        </a>
        <SiteLinks/>
        <button className="command-trigger" aria-label="Find a page or market" onClick={() => searchButton.current?.click()}>
          <Search size={17}/><span>Search markets and tools</span><kbd>Ctrl K</kbd>
        </button>
        <div className="nav-right">
          <button className="icon" title={s.light ? "Dark theme" : "Light theme"}
            aria-label={s.light ? "Dark theme" : "Light theme"} onClick={() => s.toggle("light")}>
            {s.light ? <Moon size={16} /> : <Sun size={16} />}
          </button>
          <Settings />
        </div>
      </header>
      {s.ticker && <Tape lastClose={summary.lastClose} />}
      {path === "/" && <div className="overview-bar">
        <div className="overview-title">
          <h1>Market overview</h1>
          <time>{new Date(now).toLocaleDateString("en-GB",{weekday:"short",day:"numeric",month:"short", timeZone:"UTC"})}</time>
        </div>
      <div className="status-bar" aria-label="Market session summary">

        <button aria-label="Show live countries" title={summary.lastClose ? "No tracked sessions open" : "Show open markets"} onClick={() => path === "/" ? s.showCountries("Live") : location.assign("/?status=Live")}>
          <i aria-hidden="true" className={summary.live ? "open-dot" : "closed-dot"} />
          {summary.lastClose
            ? "Last close"
            : summary.live
              ? summary.live + (summary.live === 1 ? " market open" : " markets open")
              : s.markets.length
                ? "Hours unavailable"
                : "Loading sessions…"}
        </button>
        {s.markets.length > 0 && (
          <span className="breadth"
            title={
              summary.lastClose
                ? "Share of quoted indices with a positive last change"
                : "Share of open indices with a positive change and a current-session quote"
            }
          >
            {summary.breadth !== null && <i aria-hidden="true" className="breadth-meter">
              <i style={{width: summary.breadth + "%"}}/>
              <i style={{width: summary.downShare + "%"}}/>
            </i>}
            {summary.breadth === null
              ? "Breadth unavailable"
              : summary.breadth + (summary.lastClose ? "% up at close" : "% up among open quotes")}
          </span>
        )}
        {summary.next && (
          <button className="next-session" title={summary.next.exchange + " · " + countdown(summary.next, minute)} onClick={() => path === "/" ? s.select(summary.next.id) : location.assign("/?market="+summary.next.id)}>
            <Clock3 size={14}/><span className="next-exchange">{summary.next.exchange}</span>{" "}
            {countdown(summary.next, minute).toLowerCase()}
          </button>
        )}
      </div>
      </div>}
      {path === "/" ? <Desk now={minute} lastClose={summary.lastClose} /> : <RoutedPages now={minute}/>}
      <footer className="footbar">
        {path !== "/" && !!summary.live && <a className="quick-open" aria-label="Show live countries" href="/?status=Live"><i className="open-dot"/>{summary.live} open</a>}
        <a className="feed-status" href="/status">{s.demo ? "Demo data" : "Delayed & closing prices"}</a>
        <span role="status">
          {stale ? "Reconnecting · prices may be stale" : s.connected ? "Connected" : "Connecting"}
          {issues > 0 && " · " + issues + " feeds pending"}
          {staleCount > 0 && " · " + staleCount + " stale"}
        </span>
        {s.markets.length > 0 && <a className="quote-coverage" href="/status">
          {s.markets.filter(m => m.quote).length} of {s.markets.length} quoted <ChevronRight size={13}/>
        </a>}
          <span className="current-day">{new Date(now).toLocaleDateString("en-GB", {weekday:"short",day:"numeric",month:"short", timeZone:"UTC"})}</span>
          <time className="utc">{new Date(now).toISOString().slice(11, 19)} UTC</time>

        <a href="/privacy-and-data/">Privacy and data</a>
      </footer>
    </div></div></WeeklyFeed>
  );
}
