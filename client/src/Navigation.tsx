import { useEffect, useRef, useState } from "react";
import {
  Globe2,
  Grid2X2,
  ListFilter,
  ChartNoAxesCombined,
  CalendarDays,
  Bookmark,
  Clock,
  Radio,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  Keyboard,
  Ellipsis,
  ChevronDown,
  Search,
  X,
} from "lucide-react";
import { Brand } from "./Brand";
import { useStore } from "./state";
import { marketUrl } from "./urls";
import { explicitHome } from "./preferences";

import { direction, flagCode, shortName, signed } from "./format";
import { marketMatches } from "./countries";
import { useLists } from "./watchlists";

export const pages = [
  ["/", "Globe", Globe2],
  ["/heatmap", "Heatmap", Grid2X2],
  ["/screener", "Screener", ListFilter],
  ["/compare", "Compare", ChartNoAxesCombined],
  ["/calendar", "Calendar", CalendarDays],
  ["/watchlist", "Watchlist", Bookmark],
  ["/hours", "Hours", Clock],
  ["/status", "Data status", Radio],
  ["/settings", "Settings", Settings],
] as const;
export const path = location.pathname.replace(/\/$/, "") || "/";
export const pageTitle =
  pages.find(([url]) => url === path)?.[1] ?? "Page unavailable";

const cities = [["usa","New York"],["gbr","London"],["ind","Mumbai"],["jpn","Tokyo"]];

export function SiteLinks() {
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const closeOutside = (e: PointerEvent) => {
      if (!menu.current?.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setOpen(false); trigger.current?.focus(); }
    };
    window.addEventListener("pointerdown", closeOutside);
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("pointerdown", closeOutside);
      window.removeEventListener("keydown", escape);
    };
  }, [open]);
  const primary = [pages[0], pages[1], pages[2], pages[3], pages[5]];
  const more = pages.filter(p => !primary.includes(p as typeof primary[number]));
  return <nav className="site-links" aria-label="Main navigation">
    {primary.map(([url,label]) => <a key={url} href={url === "/" ? explicitHome() : url}
      aria-current={path===url ? "page" : undefined}>{url === "/" ? "Overview" : label}</a>)}
    <div ref={menu} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <button ref={trigger} aria-expanded={open} onClick={() => setOpen(!open)}
        data-current={more.some(p=>p[0]===path) || undefined}>
        {more.find(p => p[0] === path)?.[1] ?? "More"} <ChevronDown size={14}/>
      </button>
      {open && <div className="site-menu">
        {more.map(([url,label,Icon]) => <a key={url} aria-current={url===path?"page":undefined} href={url}>
          <Icon size={16}/>{label}
        </a>)}
        <button onClick={() => {
          localStorage.setItem("wmg.rail","true");
          window.dispatchEvent(new Event("layout-reset"));
          setOpen(false);
        }}><PanelLeftOpen size={16}/>Pin sidebar</button>
      </div>}
    </div>
  </nav>;
}

export function Navigation({ searchButton }: { searchButton: React.RefObject<HTMLButtonElement | null> }) {
  const readPin = () => {
    const stored = localStorage.getItem("wmg.rail");
    return stored === "true";
  };
  const [pinned, pin] = useState(readPin);
  const [clock, setClock] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setClock(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);
  const lists = useLists();
  const saved = new Set(lists.flatMap(list => list.markets)).size;
  const [sheet, show] = useState<
    "More" | "Search" | "Keyboard shortcuts" | null
  >(null);
  const [query, search] = useState("");
  const markets = useStore((s) => s.markets);
  useEffect(() => {
    const media = matchMedia("(min-width: 1280px)");
    const reset = () => pin(readPin());
    media.addEventListener("change", reset);
    window.addEventListener("layout-reset", reset);
    return () => { window.removeEventListener("layout-reset", reset); media.removeEventListener("change", reset); };
  }, []);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (sheet) {
      dialog.current?.showModal();
      if (sheet === "Search") dialog.current?.querySelector("input")?.focus();
    }
    else dialog.current?.close();
  }, [sheet]);
  useEffect(() => {
    let prefix = 0;
    function key(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        openSearch();
        return;
      }
      if (
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        (e.target as HTMLElement)?.closest(
          "input,select,textarea,[contenteditable=true],dialog",
        )
      )
        return;
      if (e.key === "?") {
        e.preventDefault();
        show("Keyboard shortcuts");
      }
      const to = (
        { h: "/heatmap", s: "/screener", c: "/compare" } as Record<
          string,
          string
        >
      )[e.key];
      if (Date.now() < prefix && to) {
        e.preventDefault();
        location.assign(to);
      }
      prefix = e.key === "g" ? Date.now() + 1200 : 0;
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  function links(items: readonly (typeof pages)[number][]) {
    return items.map(([url, label, Icon]) => (
      <a
        key={url}
        href={url === "/" ? explicitHome() : url}
        title={label}
        aria-label={label}
        aria-current={path === url ? "page" : undefined}
      >
        <Icon size={18} strokeWidth={1.7} />
        <span>{label}</span>
        {url === "/hours" && markets.some(m => m.status === "LIVE") && <small className="rail-count">{markets.filter(m => m.status === "LIVE").length}</small>}
        {url === "/watchlist" && saved > 0 && <small className="rail-count">{saved}</small>}
      </a>
    ));
  }
  const primary = pages.filter(([url]) =>
    ["/", "/heatmap", "/screener", "/watchlist"].includes(url),
  );
  const term = query.trim();
  const shortcuts = [...new Set([...lists.flatMap(list => list.markets), "usa", "ind", "jpn", "gbr", "deu", "hkg"])].slice(0, 6);
  const results = term
    ? markets.filter(m => marketMatches(m, term) || shortName(m).toLowerCase().includes(term.toLowerCase()))
    : shortcuts.flatMap(id => markets.filter(m => m.id === id));
  const destinations = pages.filter(([,label]) => label.toLowerCase().includes(term.toLowerCase()));
  const openSearch = () => { search(""); show("Search"); };
  function moveFocus(e: React.KeyboardEvent<HTMLDialogElement>) {
    if (sheet !== "Search" || !["ArrowDown", "ArrowUp"].includes(e.key)) return;
    const items = Array.from(e.currentTarget.querySelectorAll<HTMLElement>("input, .sheet-links a"));
    const i = items.indexOf(document.activeElement as HTMLElement);
    const delta = e.key === "ArrowDown" ? 1 : -1;
    e.preventDefault();
    items[(i + delta + items.length) % items.length]?.focus();
  }
  return (
    <>
      <nav
        className={"rail" + (pinned ? " pinned" : "")}
        aria-label="Main navigation"
      >
        <div className="rail-brand">
          <a href={explicitHome()} aria-label="World Markets Globe home">
            <Brand />
          </a>
          <button
          title={pinned ? "Unpin navigation" : "Pin navigation"}
          aria-label={pinned ? "Unpin navigation" : "Pin navigation"}
          onClick={() => {
            localStorage.setItem("wmg.rail", String(!pinned));
            pin(!pinned);
          }}
        >
            {pinned ? <PanelLeftClose size={16}/> : <PanelLeftOpen size={16}/>}
          </button>
        </div>
        <div className="rail-label">Explore</div>
        {links(pages.slice(0,4))}
        <div className="rail-label">Workspace</div>
        {links(pages.slice(4,7))}
        <div className="rail-spacer"/>
        <div className="rail-clocks">
          <a href="/hours" aria-label="Exchange clocks">Local times</a>
          {cities.map(([id, city]) => {
            const m = markets.find(m => m.id === id);
            return m && <a key={id} href={marketUrl(id)} title={m.exchange + " · " + m.timezone}>
              <i className={m.status === "LIVE" ? "is-trading" : ""} aria-label={m.status === "LIVE" ? "Open" : "Outside session"}/><span>{city}</span><time>{new Date(clock).toLocaleTimeString("en-GB", {timeZone:m.timezone, hour:"2-digit",minute:"2-digit"})}</time>
            </a>;
          })}
        </div>
        {links(pages.slice(7))}
        <button className="shortcut-link" onClick={() => show("Keyboard shortcuts")} title="Keyboard shortcuts">
          <Keyboard size={18}/><span>Shortcuts</span><kbd>?</kbd>
        </button>
        <button ref={searchButton}
          title="Search pages and markets"
          aria-label="Search pages and markets"
          onClick={openSearch}
        >
          <Search size={18} />
          <span>Search · Ctrl K</span>
        </button>
      </nav>
      <nav className="bottom-tabs" aria-label="Mobile navigation">
        {links(primary)}
        <button
          aria-haspopup="dialog"
          aria-current={primary.some((p) => p[0] === path) ? undefined : "page"}
          onClick={() => show("More")}
        >
          <Ellipsis size={18} />
          More
        </button>
      </nav>
      <dialog className="nav-dialog" ref={dialog} aria-label={sheet ?? undefined} onKeyDown={moveFocus} onClose={() => show(null)}>
        <header>
          <h2>{sheet}</h2>
          <button aria-label="Close dialog" onClick={() => show(null)}>
            <X size={17} />
          </button>
        </header>
        {sheet === "More" && (
          <div className="sheet-links">
            {links(pages.filter((p) => !primary.includes(p)))}
            <button onClick={openSearch}>
              Search pages and markets
            </button>
            <a href="/privacy-and-data/">Privacy and data</a>
          </div>
        )}
        {sheet === "Keyboard shortcuts" && (
          <dl>
            <dt>Ctrl / ⌘ + K</dt>
            <dd>Search pages and markets</dd>
            <dt>G then H / S / C</dt>
            <dd>Heatmap / Screener / Compare</dd>
            <dt>Escape</dt>
            <dd>Close dialog</dd>
          </dl>
        )}
        {sheet === "Search" && (
          <>
            <input
              autoFocus
              onKeyDown={(e) => {
                if (e.key === "Enter")
                  dialog.current
                    ?.querySelector<HTMLAnchorElement>(".sheet-links a")
                    ?.click();
              }}
              aria-label="Search pages and markets"
              placeholder="Find a page, market or exchange"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            <div className="sheet-links search-results" key={term}>
              {!!results.length && <h3>{term ? "Markets" : saved ? "Saved and major indices" : "Major indices"}</h3>}
              {results.map(m => (
                <a key={m.id} href={marketUrl(m.id)} className="market-result">
                  {flagCode[m.country] && <img alt="" width={22} src={"/flags/" + flagCode[m.country] + ".svg"}/>}
                  <span>{m.name}<small>{shortName(m)}</small></span>
                  {m.quote && <strong className={direction(m.quote.percent)}>{signed(m.quote.percent)}%</strong>}
                </a>
              ))}
              {!!destinations.length && <><h3>Pages</h3>{links(destinations)}</>}
              {!results.length && !destinations.length && <p>No matches. Try a country, exchange or index name.</p>}
            </div>
          </>
        )}
      </dialog>
    </>
  );
}
