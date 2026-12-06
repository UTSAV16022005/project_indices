import { memo, useState, useEffect, useRef } from "react";
import { countries } from "./countries";
import {
  Globe2,
  TrendingUp,
  TrendingDown,
  ArrowUpRight,
  Clock3,
  Sun,
  Moon,
  SlidersHorizontal,
  Check,
  Palette,
  SunMoon,
  Rotate3D,
  TriangleAlert,
  Clock4,
  Orbit,
} from "lucide-react";
import { useStore, connect } from "./state";
import { Globe } from "./Globe";
import { Directory } from "./Directory";
import { Timeline } from "./Timeline";
import { AccountLink } from "./AccountControls";
import { shortName, signed } from "./format";
import { motion, useReducedMotion } from "framer-motion";
const MarketGlobe = memo(Globe),
  MarketDirectory = memo(Directory),
  SessionTimeline = memo(Timeline);
const Tape = memo(function Tape() {
  const markets = useStore((s) => s.markets),
    select = useStore((s) => s.select);
  const ref = useRef<HTMLDivElement>(null);
  // Keyboard and reduced-motion users can scroll the complete tape horizontally.
  const arranged = markets.filter(m => m.quote).sort((a, b) => {
    const rank = (id: string) => {
      const p = ["usa", "gbr", "deu", "jpn", "ind", "hkg", "aus"].indexOf(id);
      return p < 0 ? 8 : p;
    };
    return rank(a.id) - rank(b.id);
  });
  return (
    <div className="tape" ref={ref} aria-label="Index ticker tape" tabIndex={0}>
      <div className="tape-flow">
        {[0, 1].map((copy) => (
          <div key={copy} className="tape-group" aria-hidden={copy === 1}>
            {arranged.map((m) => (
              <button
                key={m.id}
                tabIndex={copy ? -1 : 0}
                onClick={() => select(m.id)}
              >
                <b>{shortName(m)}</b>
                <span
                  className={m.quote && m.quote.percent < 0 ? "down" : "up"}
                >
                  {m.quote
                    ? (m.quote.percent >= 0 ? "▴ " : "▾ ") +
                      signed(m.quote.percent) +
                      "%"
                    : "—"}
                </span>
              </button>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
});
export function App() {
  const s = useStore(),
    [now, setNow] = useState(Date.now()),
    [settings, setSettings] = useState(false),
    [section, setSection] = useState(
      location.hash === "#timeline" ? "timeline" : "overview",
    );
  const settingsRef = useRef<HTMLDivElement>(null),
    mounted = useRef(Date.now()),
    reduce = useReducedMotion();
  const marketTitle = s.markets.find(m => m.id === s.selected)?.indexName;
  useEffect(() => {
    document.title = "World Markets Globe · " + (marketTitle || "Market overview");
  }, [marketTitle]);
  useEffect(() => {
    const cleanup = connect(),
      timer = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearInterval(timer);
      cleanup();
    };
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = s.light ? "light" : "dark";
    document.documentElement.dataset.palette = s.accessible
      ? "accessible"
      : "standard";
    document
      .querySelector("meta[name=theme-color]")
      ?.setAttribute("content", s.light ? "#f5f6f6" : "#0b0d10");
  }, [s.light, s.accessible]);
  useEffect(() => {
    if (!settings) return;
    const click = (e: PointerEvent) => {
      if (!settingsRef.current?.contains(e.target as Node)) setSettings(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSettings(false);
    };
    window.addEventListener("pointerdown", click);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("pointerdown", click);
      window.removeEventListener("keydown", esc);
    };
  }, [settings]);
  useEffect(() => {
    const el = document.getElementById("timeline");
    if (!el) return;
    const observer = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && e.boundingClientRect.top < innerHeight * 0.6)
          setSection("timeline");
        else setSection("overview");
      },
      { threshold: [0, 0.25, 0.65] },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const live = s.markets.filter((m) => m.status === "LIVE"),
    up = live.filter(
      (m) =>
        m.quote &&
        m.quote.sessionDate ===
          new Intl.DateTimeFormat("en-CA", {
            timeZone: m.timezone,
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
          }).format(now) &&
        m.quote.percent > 0,
    ).length;
  const down = live.filter(
    (m) =>
      m.quote &&
      m.quote.sessionDate ===
        new Intl.DateTimeFormat("en-CA", {
          timeZone: m.timezone,
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).format(now) &&
      m.quote.percent < 0,
  ).length;
  const stale =
      (!s.connected && (!!s.seen || now - mounted.current > 45000)) ||
      (s.connected && now - s.seen > 45000),
    issues = s.markets.filter((m) => m.feedIssue).length;
  return (
    <>
      <header id="overview" className="topbar">
        <div className="navbar">
          <a
            href="#overview"
            className="brand"
            aria-label="World Markets Globe home"
          >
            <img alt="" src="/globe.svg" />
            <span>
              World Markets <b>Globe</b>
            </span>
          </a>
          <nav>
            <a
              className={section === "overview" ? "on" : ""}
              href="#overview"
              onClick={() => setSection("overview")}
            >
              Overview
            </a>
            <a
              className={section === "timeline" ? "on" : ""}
              href="#timeline"
              onClick={() => setSection("timeline")}
            >
              Timeline
            </a>
          </nav>
          <div className="nav-right">
            <span className="delay-label">
              <Clock4 size={12} />
              {s.demo ? "Demo data" : "Delayed & closing prices"}
            </span>
            <span
              className={"connected " + (s.connected && !stale ? "on" : "")}
            >
              <i />
              {stale
                ? "Reconnecting"
                : s.connected
                  ? "Connected"
                  : "Connecting"}
            </span>
            <span className="nav-divider" />
            <AccountLink />
            <button
              className="nav-icon"
              title={s.light ? "Dark theme" : "Light theme"}
              aria-label={s.light ? "Dark theme" : "Light theme"}
              onClick={() => s.toggle("light")}
            >
              {s.light ? <Moon /> : <Sun />}
            </button>
            <div className="settings" ref={settingsRef}>
              <button
                className={"nav-icon " + (settings ? "active" : "")}
                aria-label="Display settings"
                title="Display settings"
                aria-expanded={settings}
                onClick={() => setSettings(!settings)}
              >
                <SlidersHorizontal />
              </button>
              {settings && (
                <div className="popover settings-menu">
                  <div className="menu-title">Display settings</div>
                  {(
                    [
                      ["accessible", "Colour-blind palette", Palette],
                      ["night", "Day / night shadow", SunMoon],
                      ["follow", "Follow the sun", Orbit],
                      ["rotate", "Idle rotation", Rotate3D],
                    ] as const
                  ).map(([k, txt, Icon]) => (
                    <button
                      key={k}
                      aria-pressed={s[k]}
                      onClick={() => s.toggle(k)}
                    >
                      <Icon size={16} />
                      {txt}
                      <span className={"toggle " + (s[k] ? "on" : "")}>
                        {s[k] && <Check size={10} />}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </header>
      <Tape />
      <main>
        <div className="page-heading">
          <div>
            <div className="eyebrow">
              <span className="monitor-light" />
              GLOBAL EQUITIES
            </div>
            <h1>World market <em>atlas</em></h1>
          </div>
          <div className="page-clock">
            <div>
              <Clock3 size={15} />
              <b>
                {new Date(now).toLocaleTimeString("en-GB", {
                  timeZone: "UTC",
                  hour12: false,
                })}
              </b>
              <span>UTC</span>
            </div>
            <small>
              {new Date(now).toLocaleDateString("en-GB", {
                weekday: "long",
                day: "numeric",
                month: "short",
                year: "numeric",
                timeZone: "UTC",
              })}
            </small>
          </div>
        </div>
        {s.demo && (
          <div className="warning">DEMO DATA · Development fixtures</div>
        )}
        {(stale || issues > 0) && (
          <div className="warning" role="status">
            <TriangleAlert size={15} />
            {stale
              ? "Stale data · Connection interrupted. Showing the last received prices."
              : "Stale data · " +
                issues +
                " " +
                (issues === 1 ? "feed is" : "feeds are") +
                " awaiting a fresh quote."}
          </div>
        )}
        <div className="summary">
          {[
            {
              label: "All countries & areas",
              value: countries.length,
              note: s.markets.length ? new Set(s.markets.map(m => m.country)).size + " with market records" : "Browse the world",
              Icon: Globe2,
              tone: "neutral",
            },
            {
              label: "Live countries",
              value: new Set(live.map(m => m.country)).size,
              note: live.length + (live.length === 1 ? " open listing" : " open listings"),
              Icon: ArrowUpRight,
              tone: "mint",
            },
            {
              label: "Advancing",
              value: up,
              note: "among live indices",
              Icon: TrendingUp,
              tone: "up",
            },
            {
              label: "Declining",
              value: down,
              note: "among live indices",
              Icon: TrendingDown,
              tone: "down",
            },
          ].map(({ label, value, note, Icon, tone }) => {
            const content = <>
              <span className="stat-top">
                <span>{label}</span>
                <Icon size={16} />
              </span>
              <span className="stat-data">
                <strong>
                  {tone === "neutral" || s.markets.length ? String(value).padStart(2, "0") : "—"}
                </strong>
                <small>{note}</small>
              </span>
            </>;
            if (tone === "mint" || tone === "neutral") return (
              <button key={label} className={"stat stat-" + tone} aria-label={tone === "mint" ? "Show live countries" : "Show all countries"}
                aria-controls="market-directory" onClick={() => {
                  s.showCountries(tone === "mint" ? "Live" : "All");
                  requestAnimationFrame(() => {
                    const directory = document.getElementById("market-directory");
                    directory?.focus({ preventScroll: true });
                    directory?.scrollIntoView({ block: "nearest", behavior: reduce ? "instant" : "smooth" });
                  });
                }}>{content}</button>
            );
            return <div key={label} className={"stat stat-" + tone}>{content}</div>;
          })}
        </div>
        <motion.div
          className="workspace"
          initial={{ opacity: reduce ? 1 : 0.65 }}
          animate={{ opacity: 1 }}
        >
          <MarketGlobe />
          <MarketDirectory now={Math.floor(now / 60000) * 60000} />
        </motion.div>
        <div className="section-gap" />
        <SessionTimeline now={Math.floor(now / 15000) * 15000} />
      </main>
      <footer>
        <span>
          <img src="/globe.svg" alt="" />
          World Markets Globe
        </span>
        <p>Data may be delayed. For information only, not financial advice. <a href="/privacy-and-data/">Privacy and data</a></p>
      </footer>
    </>
  );
}
