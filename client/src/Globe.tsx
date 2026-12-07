import { useEffect, useMemo, useRef, useState } from "react";
import {
  Globe2,
  Plus,
  Minus,
  Scan,
  Layers3,
  Rotate3D,
  SunMoon,
  Sun,
  MousePointer2,
  Check,
  X,
  Pause,
  Play,
} from "lucide-react";
import { useStore, matches } from "./state";
import { countryByIso } from "./countries";
import { direction, signed, shortName, shortDate } from "./format";
import type { GlobeInput, GlobeController, Country } from "./globe/geo";

export function Globe({lastClose}: {lastClose: boolean}) {
  const s = useStore(),
    host = useRef<HTMLDivElement>(null),
    controller = useRef<GlobeController | null>(null),
    coords = useRef<HTMLSpanElement>(null);
  const [layers, setLayers] = useState(false),
    [failure, setFailure] = useState(false),
    [loading, setLoading] = useState(true);
  const [hover, setHover] = useState<{
    iso: string;
    x: number;
    y: number;
  } | null>(null);
  const input = useMemo<GlobeInput>(
    () => ({
      markets: s.markets,
      liveOnly: s.filter === "Live",
      visible: new Set(s.markets.filter((m) => matches(m, s)).map((m) => m.id)),
      accessible: s.accessible,
      night: s.night,
      selected: s.selected ?? s.untrackedCountry,
      follow: s.follow,
      rotate: s.rotate,
      light: s.light,
    }),
    [
      s.markets,
      s.search,
      s.region,
      s.filter,
      s.accessible,
      s.night,
      s.selected,
      s.untrackedCountry,
      s.follow,
      s.rotate,
      s.light,
    ],
  );
  const latest = useRef(input);
  latest.current = input;
  useEffect(() => {
    let active = true;
    const abort = new AbortController();
    async function init() {
      try {
        const mobile = matchMedia("(max-width: 720px)").matches;
        const [geo, engine] = await Promise.all([
          fetch("/maps/" + (mobile ? "110m" : "50m") + ".json", {
            signal: abort.signal,
          }).then((r) => r.json()),
          import("./globe/render"),
        ]);
        if (!active || !host.current) return;
        const handlers = {
          pick: (iso: string) => {
            const m = latest.current.markets.find(
              (m) => m.country === iso && latest.current.visible.has(m.id),
            );
            const state = useStore.getState();
            const market = m ?? latest.current.markets.find((entry) => entry.country === iso);
            if (market) state.select(market.id);
            else state.selectCountry(iso);
          },
          hover: (iso: string | null, x: number, y: number) =>
            setHover(iso ? { iso, x, y } : null),
          coords: (a: number, b: number) => {
            if (coords.current)
              coords.current.textContent =
                Math.abs(a).toFixed(1) +
                "° " +
                (a >= 0 ? "N" : "S") +
                "   " +
                Math.abs(b).toFixed(1) +
                "° " +
                (b >= 0 ? "E" : "W");
          },
        };
        try {
          controller.current = engine.renderGlobe(
            host.current,
            geo.features as Country[],
            latest.current,
            handlers,
          );
        } catch {
          const fallback = await import("./globe/fallback");
          if (!active || !host.current) return;
          const low = mobile
            ? geo
            : await fetch("/maps/110m.json", { signal: abort.signal }).then(
                (r) => r.json(),
              );
          if (!active) return;
          host.current.replaceChildren();
          controller.current = fallback.renderFallback(
            host.current,
            low.features,
            latest.current,
            handlers,
          );
        }
        const state = useStore.getState(),
          m = state.markets.find((m) => m.id === state.focus);
        if (m) controller.current.focus(m.country);
        else if (state.focus && countryByIso.has(state.focus)) controller.current.focus(state.focus);
        else if (latest.current.liveOnly) controller.current.home();
        setLoading(false);
      } catch {
        if (active) {
          setFailure(true);
          setLoading(false);
        }
      }
    }
    void init();
    return () => {
      active = false;
      abort.abort();
      controller.current?.dispose();
      controller.current = null;
    };
  }, []);
  useEffect(() => controller.current?.update(input), [input]);
  useEffect(() => {
    if ((s.overviewSeq || latest.current.liveOnly) && !latest.current.selected) controller.current?.home();
  }, [s.overviewSeq, s.markets.length > 0]);
  const focusIso = s.markets.find((m) => m.id === s.focus)?.country ?? (s.focus && countryByIso.has(s.focus) ? s.focus : null);
  useEffect(() => {
    if (focusIso) controller.current?.focus(focusIso);
  }, [s.focusSeq, focusIso]);
  useEffect(() => {
    if (!(s.selected || s.untrackedCountry) || !matchMedia("(max-width: 700px)").matches) return;
    const stage = host.current, sheet = document.querySelector(".directory.has-detail");
    if (!stage || !sheet) return;
    const frame = stage.getBoundingClientRect();
    if (frame.bottom > sheet.getBoundingClientRect().top || frame.top < 0)
      stage.scrollIntoView({ block: "start", behavior: "instant" });
  }, [s.selected, s.untrackedCountry, s.focusSeq, focusIso]);
  const hovered = hover
    ? s.markets.find((m) => m.country === hover.iso && input.visible.has(m.id))
    : null;
  return (
    <section className="panel globe-card" id="market-globe">
      <div className="panel-head">
        <div className="head-title">
          <h1>Market globe</h1>
        </div>
        <div className="map-modes" role="group" aria-label="Globe colouring">
          <button aria-pressed={!input.liveOnly} onClick={() => s.setFilter("All")}>{lastClose ? "Last close" : "Price change"}</button>
          <button aria-pressed={input.liveOnly} onClick={() => s.setFilter("Live")}>Live now</button>
        </div>
        <div className="layer-wrap">
          <button
            className={"small-button " + (layers ? "active" : "")}
            aria-label="Layers"
            aria-expanded={layers}
            onClick={() => setLayers(!layers)}
          >
            <Layers3 size={15} />
            <span>Layers</span>
          </button>
          {layers && (
            <div className="popover layer-menu">
              <div className="menu-title">
                Globe layers
                <button
                  className="icon"
                  aria-label="Close layers"
                  onClick={() => setLayers(false)}
                >
                  <X size={15} />
                </button>
              </div>
              {(
                [
                  ["night", "Day / night", SunMoon],
                  ["follow", "Follow the sun", Sun],
                  ["rotate", "Idle rotation", Rotate3D],
                ] as const
              ).map(([k, name, Icon]) => (
                <button key={k} aria-pressed={s[k]} onClick={() => s.toggle(k)}>
                  <Icon size={16} />
                  {name}
                  <span className={"toggle " + (s[k] ? "on" : "")}>
                    {s[k] && <Check size={10} />}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="globe-stage">
        <div className="map-host" ref={host} />
        {loading && <span className="map-message">Loading geography…</span>}
        {failure && (
          <span className="map-message">
            Map unavailable. Select an index in the directory.
          </span>
        )}
        <div className="coordinates">
          <i /> <span ref={coords}>24.0° N　31.0° E</span>
        </div>
        <div className="zoom-tools">
          {(
            [
              [Plus, "Zoom in", () => controller.current?.zoom(0.86)],
              [Minus, "Zoom out", () => controller.current?.zoom(1.16)],
              [Scan, "Reset globe view", () => controller.current?.home()],
              [
                s.rotate ? Pause : Play,
                s.rotate ? "Pause rotation" : "Resume rotation",
                () => s.toggle("rotate"),
              ],
            ] as const
          ).map(([Icon, title, click]) => (
            <button
              key={title}
              title={title}
              aria-label={title}
              onClick={click}
            >
              <Icon size={16} />
            </button>
          ))}
        </div>
        <span className="drag-hint">
          <MousePointer2 size={12} /> Drag to rotate · Select a country to zoom
        </span>
      </div>
      <div className="globe-legend">
        {input.liveOnly ? <>
          <span>Market hours</span>
          <span className="legend-key"><i style={{background: "var(--open-land)"}} /> Open now</span>
          <span className="legend-key"><i style={{background: "var(--land)"}} /> Other countries</span>
        </> : <>
        <span>{lastClose ? "Last close change" : "Session change"}</span>
        <div className="scale">
          <small>−3%</small>
          <i className="loss-strong"/><i className="loss-mid"/><i className="loss-low"/><i className="flat-key"/><i className="gain-low"/><i className="gain-mid"/><i className="gain-strong"/>
          <small>+3%</small>
        </div>
        <span className="untracked"><i style={{ background: "var(--no-quote)" }} />No quote</span>
        <span className="untracked">
          <i />
          Untracked
        </span>
        </>}
      </div>
      {hover && (
        <div
          className="map-tooltip"
          style={{
            left: Math.min(hover.x + 14, innerWidth - 211),
            top: Math.min(hover.y + 15, innerHeight - 105),
          }}
        >
          <b>{countryByIso.get(hover.iso)?.name ?? hover.iso}</b>
          {hovered ? <>
          <span>
            {shortName(hovered)} · {hovered.status === "UNKNOWN" ? "Hours unknown" : hovered.status.toLowerCase()}
          </span>
          <strong
            className={hovered.quote ? direction(hovered.quote.percent) : ""}
          >
            {hovered.quote ? signed(hovered.quote.percent) + "%" : "No quote"}
          </strong>
          {hovered.status === "CLOSED" && hovered.quote && (
            <small>{shortDate(hovered.quote.sessionDate)} close</small>
          )}
          </> : <span>{s.markets.some(m => m.country === hover.iso) ? "Outside current filters" : s.markets.length ? "No tracked listing" : "Market coverage pending"}</span>}
        </div>
      )}
    </section>
  );
}
