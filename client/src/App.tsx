import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Activity, Check, Globe2, Moon, Settings2, Sun } from "lucide-react";
import type { Market } from "../../shared/types";
import { connect, useStore } from "./state";
import { Navigation, path, pageTitle } from "./Navigation";
import { DataPages } from "./DataPages";
import "./pages.css";
import {bindPreferences,explicitHome} from "./preferences";
import { countdown, direction, number, shortName, signed } from "./format";
import { marketSummary } from "./marketSummary";
import { Workspace } from "./Workspace";

const Desk = memo(Workspace);
const priority = ["usa", "gbr", "deu", "jpn", "ind", "hkg", "aus"];
const Tape = memo(function Tape({ lastClose }: { lastClose: boolean }) {
  const markets = useStore((s) => s.markets),
    select = useStore((s) => s.select);
  const rank = (m: Market) => (priority.includes(m.id) ? priority.indexOf(m.id) : priority.length);
  const quoted = markets.filter((m) => m.quote).sort((a, b) => rank(a) - rank(b));
  return (
    <div className="tape" aria-label="Index ticker tape" tabIndex={0}>
      {quoted.length ? (
        quoted.map((m) => (
          <button key={m.id} onClick={() => path === "/" ? select(m.id) : location.assign("/?market="+m.id)} title={m.indexName}>
            <b>{shortName(m)}</b>
            <span className="num">{number(m.quote!.level)}</span>
            <span className={"num " + direction(m.quote!.percent)}>
              {signed(m.quote!.percent)}%
            </span>
          </button>
        ))
      ) : (
        <span className="ticker-empty">
          {markets.length ? "No index quotes available" : "Loading index quotes…"}
        </span>
      )}
      {lastClose && <span className="sr-only">Last reported prices</span>}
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
  const mounted = useRef(now);
  const minute = Math.floor(now / 60000) * 60000;
  const summary = useMemo(() => marketSummary(s.markets, minute), [s.markets, minute]);
  const marketTitle = s.markets.find((m) => m.id === s.selected)?.indexName;
  useEffect(() => {
    document.title = (path === "/" && marketTitle ? "Globe · "+marketTitle : pageTitle) + " · World Markets Globe";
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
  const issues = s.markets.filter((m) => m.feedIssue).length;
  return (
    <div className="app-shell"><Navigation/><div className="terminal" id="overview">
      <header className="topbar">
        <a className="brand" href={explicitHome()} aria-label="World Markets Globe home">
          <Globe2 size={22} strokeWidth={1.6} />
          World Markets Globe
        </a>
        <span className="workspace-name">Equities</span>
        <div className="nav-right">
          <time className="utc">{new Date(now).toISOString().slice(11, 19)} UTC</time>

          <button
            className="icon"
            title={s.light ? "Dark theme" : "Light theme"}
            aria-label={s.light ? "Dark theme" : "Light theme"}
            onClick={() => s.toggle("light")}
          >
            {s.light ? <Moon size={16} /> : <Sun size={16} />}
          </button>
          <Settings />
        </div>
      </header>
      {s.ticker && <Tape lastClose={summary.lastClose} />}
      <div className="status-bar" aria-label="Market session summary">
        <Activity size={15} />
        <button aria-label="Show live countries" title={summary.lastClose ? "No tracked sessions open" : "Show open markets"} onClick={() => path === "/" ? s.showCountries("Live") : location.assign("/?status=Live")}>
          {summary.lastClose
            ? "Last close"
            : summary.live
              ? summary.live + (summary.live === 1 ? " market open" : " markets open")
              : s.markets.length
                ? "Hours unavailable"
                : "Loading sessions…"}
        </button>
        {s.markets.length > 0 && (
          <span
            title={
              summary.lastClose
                ? "Share of quoted indices with a positive last change"
                : "Share of open indices with a positive change and a current-session quote"
            }
          >
            {summary.breadth === null
              ? "Breadth unavailable"
              : "Breadth " + summary.breadth + "% up"}
          </span>
        )}
        {summary.next && (
          <button className="next-session" onClick={() => path === "/" ? s.select(summary.next.id) : location.assign("/?market="+summary.next.id)}>
            Next open: {summary.next.exchange}{" "}
            {countdown(summary.next, minute).replace("Opens ", "")}
          </button>
        )}
      </div>
      {path === "/" ? <Desk now={minute} lastClose={summary.lastClose} /> : <RoutedPages now={minute}/>}
      <footer className="footbar">
        <span>{s.demo ? "Demo data" : "Delayed & closing prices"}</span>
        <span role="status">
          {stale ? "Reconnecting · prices may be stale" : s.connected ? "Connected" : "Connecting"}
          {issues > 0 && " · " + issues + " feeds awaiting quotes"}
        </span>
        <a href="/privacy-and-data/">Privacy and data</a>
      </footer>
    </div></div>
  );
}
