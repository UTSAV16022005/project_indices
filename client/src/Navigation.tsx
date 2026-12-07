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
  Pin,
  Ellipsis,
  Search,
  X,
} from "lucide-react";
import { AccountLink } from "./AccountControls";
import { useStore } from "./state";
import { marketUrl } from "./account";
import { explicitHome } from "./preferences";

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

export function Navigation() {
  const [pinned, pin] = useState(localStorage.getItem("wmg.rail") === "true");
  const [sheet, show] = useState<
    "More" | "Search" | "Keyboard shortcuts" | null
  >(null);
  const [query, search] = useState("");
  const markets = useStore((s) => s.markets);
  useEffect(() => {
    const reset = () => pin(false);
    window.addEventListener("layout-reset", reset);
    return () => window.removeEventListener("layout-reset", reset);
  }, []);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (sheet) dialog.current?.showModal();
    else dialog.current?.close();
  }, [sheet]);
  useEffect(() => {
    let prefix = 0;
    function key(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        search("");
        show("Search");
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
        <Icon size={18} />
        <span>{label}</span>
      </a>
    ));
  }
  const primary = pages.filter(([url]) =>
    ["/", "/heatmap", "/screener", "/watchlist"].includes(url),
  );
  const results = markets.filter((m) =>
    (m.name + " " + m.indexName + " " + m.id + " " + m.exchange)
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  return (
    <>
      <nav
        className={"rail" + (pinned ? " pinned" : "")}
        aria-label="Main navigation"
      >
        <button
          title="Pin navigation"
          aria-label="Pin navigation"
          aria-pressed={pinned}
          onClick={() => {
            localStorage.setItem("wmg.rail", String(!pinned));
            pin(!pinned);
          }}
        >
          <Pin size={17} />
          <span>Pin navigation</span>
        </button>
        {links(pages)}
        <button
          title="Search pages and markets"
          aria-label="Search pages and markets"
          onClick={() => {
            search("");
            show("Search");
          }}
        >
          <Search size={18} />
          <span>Search · Ctrl K</span>
        </button>
        <AccountLink />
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
      <dialog className="nav-dialog" ref={dialog} onClose={() => show(null)}>
        <header>
          <h2>{sheet}</h2>
          <button aria-label="Close dialog" onClick={() => show(null)}>
            <X size={17} />
          </button>
        </header>
        {sheet === "More" && (
          <div className="sheet-links">
            {links(pages.filter((p) => !primary.includes(p)))}
            <button onClick={() => show("Search")}>
              Search pages and markets
            </button>
            <AccountLink />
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
            <div className="sheet-links">
              {links(
                pages.filter((p) =>
                  p[1].toLowerCase().includes(query.toLowerCase()),
                ),
              )}
              {results.map((m) => (
                <a key={m.id} href={marketUrl(m.id)}>
                  {m.indexName} · {m.name}
                </a>
              ))}
              {!results.length &&
                !pages.some((p) =>
                  p[1].toLowerCase().includes(query.toLowerCase()),
                ) && <p>No pages or markets match this search.</p>}
            </div>
          </>
        )}
      </dialog>
    </>
  );
}
