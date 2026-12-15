import { useEffect, useMemo, useRef, useState } from "react";
import {
  Tags,
  Earth,
  Map as MapIcon,
  Radio,
  ChevronDown,
  Plus,
  Minus,
  Scan,
  Layers3,
  Rotate3D,
  SunMoon,
  Sun,
  Maximize2,
  Minimize2,
  Check,
  ChartNoAxesColumn,
  X,
  Pause,
  Play,
} from "lucide-react";
import { regions } from "../../shared/types";
import { useStore, matches } from "./state";
import { countryByIso } from "./countries";
import { direction, signed, number, shortName, shortDate } from "./format";
import type { GlobeInput, GlobeController, Country } from "./globe/geo";

import { projectLabels, mapLabels } from "./globe/labels";
import { renderAtlas } from "./globe/atlas";
import { preferred } from "./globe/geo";
import { Scale } from "./MarketMarks";
import { useMarketPeriod } from "./MarketPeriod";
import { periods, type Horizon } from "./screenerData";

function RegionalBreadth() {
  const {markets, region, setRegion, showCountries} = useStore();
  const {metric} = useMarketPeriod();
  return <div className="regional-breadth" aria-label="Regional market breadth">
    {regions.map(name => {
      const usable = markets.filter(m => m.region === name && metric.returns.has(m.id));
      const up = usable.filter(m => metric.returns.get(m.id)! > 0).length;
      const down = usable.filter(m => metric.returns.get(m.id)! < 0).length;
      const flat = usable.length - up - down;
      const counts = up + " up, " + flat + " flat, " + down + " down";
      return <button key={name} aria-pressed={region === name}
        title={name + " · " + counts + " · " + metric.period + " returns excluding stale or missing data"}
        onClick={() => {
          showCountries("All");
          if (name !== region) setRegion(name);
        }}>
        <strong>{name}</strong>
        {usable.length ? <>
          <span className="region-meter" aria-hidden="true">
            <i style={{flex:up}}/><i style={{flex:flat}}/><i style={{flex:down}}/>
          </span>
          <span className="counts"><b className="up">{up} up</b><span>{flat} flat</span><b className="down">{down} down</b></span>
        </> : <span>{markets.length ? "No recent prices" : "Loading…"}</span>}
      </button>;
    })}
  </div>;
}

export function Globe({lastClose}: {lastClose: boolean}) {
  const {metric, select: choosePeriod, available, message} = useMarketPeriod();
  const s = useStore(),
    host = useRef<HTMLDivElement>(null),
    controller = useRef<GlobeController | null>(null),
    tags = useRef<HTMLDivElement>(null);
  const view = useRef({ lat: 0, lng: 0, zoom: 1 });
  const [expanded, expand] = useState(false);
  const [breadth, showBreadth] = useState(false);
  const [flat, setFlat] = useState(() => {
    const choice = new URLSearchParams(location.search).get("view") ?? localStorage.getItem("wmg.projection");
    return choice === "map";
  });
  const placeLabels = flat ? mapLabels : projectLabels;
  function projection(map: boolean) {
    if (flat === map) return;
    const choice = map ? "map" : "globe";
    const url = new URL(location.href);
    url.searchParams.set("view",choice);
    history.replaceState(null,"",url);
    try { localStorage.setItem("wmg.projection", choice); } catch {}
    setHover(null);
    setLayers(false);
    setFlat(map);
  }
  useEffect(() => {
    if (!expanded) return;
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector("dialog[open]")) expand(false);
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [expanded]);
  useEffect(() => { expand(false); }, [s.selected, s.untrackedCountry]);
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
      metric,
      region: s.region,
      liveOnly: s.filter === "Live",
      visible: new Set(s.markets.filter((m) => matches(m, s)).map((m) => m.id)),
      accessible: s.accessible,
      night: s.night,
      selected: s.selected ?? s.untrackedCountry,
      follow: s.follow && !s.region,
      rotate: s.rotate && !s.region,
      light: s.light,
    }),
    [
      s.markets,
      metric,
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
    setLoading(true);
    setFailure(false);
    const abort = new AbortController();
    async function init() {
      try {
        const mobile = matchMedia("(max-width: 720px)").matches;
        const [geo, engine] = await Promise.all([
          fetch("/maps/" + (mobile ? "110m" : "50m") + ".json", {
            signal: abort.signal,
          }).then((r) => r.json()),
          flat ? Promise.resolve({renderGlobe:renderAtlas}) : import("./globe/render"),
        ]);
        if (!active || !host.current) return;
        const handlers = {
          pick: (iso: string) => {
            const market = preferred(latest.current.markets, latest.current.visible, latest.current.metric).get(iso);
            const state = useStore.getState();
            if (market) state.select(market.id);
            else state.selectCountry(iso);
          },
          hover: (iso: string | null, x: number, y: number) =>
            setHover(iso ? { iso, x, y } : null),
          coords: (lat: number, lng: number, zoom: number) => {
            if ((view.current.zoom > 1.1) !== (zoom > 1.1))
              host.current?.closest(".globe-card")?.toggleAttribute("data-zoomed", zoom > 1.1);
            view.current = { lat, lng, zoom };
            if (tags.current) placeLabels(tags.current, view.current);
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
          if (flat) throw Error("Map unavailable");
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
        else if (latest.current.liveOnly || latest.current.region) controller.current.home();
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
  }, [flat]);
  useEffect(() => controller.current?.update(input), [input]);
  useEffect(() => {
    if ((s.overviewSeq || latest.current.liveOnly || latest.current.region) && !latest.current.selected) controller.current?.home();
  }, [s.overviewSeq, s.markets.length > 0]);
  const focusIso = s.markets.find((m) => m.id === s.focus)?.country ?? (s.focus && countryByIso.has(s.focus) ? s.focus : null);
  useEffect(() => {
    if (focusIso) controller.current?.focus(focusIso);
    else if (!s.focus && s.focusSeq) controller.current?.home();
  }, [s.focusSeq, focusIso]);
  useEffect(() => {
    if (!(s.selected || s.untrackedCountry) || !matchMedia("(max-width: 767px)").matches) return;
    const stage = host.current, sheet = document.querySelector(".directory.has-detail");
    if (!stage || !sheet) return;
    const frame = stage.getBoundingClientRect();
    if (frame.bottom > sheet.getBoundingClientRect().top || frame.top < 0)
      stage.scrollIntoView({ block: "start", behavior: "instant" });
  }, [s.selected, s.untrackedCountry, s.focusSeq, focusIso]);
  const countries = useMemo(() => preferred(input.markets, input.visible, metric), [input.markets, input.visible, metric]);
  const entry = hover && countries.get(hover.iso);
  const hovered = entry && input.visible.has(entry.id) ? entry : null;
  const hoveredReturn = hovered && metric.returns.get(hovered.id);
  const selected = s.markets.find(m => m.id === s.selected);
  const labels = s.labels && !input.selected && !input.liveOnly && !loading;
  const tagMarkets = useMemo(() => {
    const priority = ["USA","IND","JPN","BRA","GBR","DEU","AUS","ZAF","CHN","CAN","SAU","IDN","MEX","KOR","FRA","TUR","EGY","ESP","ARG","KEN","NGA","TWN","SGP","NZL"];
    return priority.map(iso => countries.get(iso)).filter(m =>
      m && metric.returns.has(m.id) && input.visible.has(m.id) && shortName(m).length <= 14);
  }, [countries, metric, input.visible]);
  function showPeriod(p: Horizon) {
    if (input.liveOnly) s.setFilter("All");
    choosePeriod(p);
  }
  useEffect(() => {
    const el = tags.current;
    if (!el) return;
    const observer = new ResizeObserver(() => placeLabels(el, view.current));
    observer.observe(el);
    placeLabels(el, view.current);
    return () => observer.disconnect();
  }, [labels, tagMarkets, placeLabels]);
  return (
    <section className="panel globe-card" data-projection={flat ? "map" : "globe"} data-focused={!!input.selected || undefined} data-region={input.region || undefined} data-expanded={expanded || undefined} id="market-globe">
      <div className="panel-head">
        <div className="projection" role="group" aria-label="Map projection">
          <button aria-label="3D globe" title="3D globe" aria-pressed={!flat} onClick={() => projection(false)}><Earth size={16}/><span>Globe</span></button>
          <button aria-label="World map" title="World map" aria-pressed={flat} onClick={() => projection(true)}><MapIcon size={16}/><span>Map</span></button>
        </div>
        <div className="head-title">
          {input.selected ? <h1><button className="refocus" title="Center this country" onClick={() => {
            const iso = selected?.country ?? s.untrackedCountry;
            if (iso) controller.current?.focus(iso);
          }}>{selected?.name ?? (s.untrackedCountry && countryByIso.get(s.untrackedCountry)?.name) ?? "Market details"}</button></h1> :
          <div className="region-jump">
            <h1>{s.region ?? "All regions"}</h1><ChevronDown size={15}/>
            <select aria-label="Explore a region" value={s.region ?? ""} onChange={event => {
              s.setSearch("");
              s.setRegion(regions.find(name => name === event.target.value) ?? null);
            }}>
              <option value="">All regions</option>
              {regions.map(name => <option key={name}>{name}</option>)}
            </select>
          </div>}
        </div>
        <div className="map-modes" role="group" aria-label="Return period">
          {periods.map(p => <button key={p} aria-pressed={metric.period === p && !input.liveOnly}
            disabled={!available(p)} title={available(p) ? p + " price change" : "No historical baseline"}
            onClick={() => showPeriod(p)}>{p}</button>)}
          <select aria-label="Return period" value={metric.period} onChange={e=>showPeriod(e.target.value as Horizon)}>
            {periods.map(p=><option key={p} disabled={!available(p)}>{p}</option>)}
          </select>
        </div>
        <button className="open-only" aria-label="Live now" title="Show open markets" aria-pressed={input.liveOnly}
          onClick={() => s.setFilter(input.liveOnly ? "All" : "Live")}><Radio size={16}/><span>Live now</span></button>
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
                {flat ? "Map layers" : "Globe layers"}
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
                  ["labels", "Index labels", Tags],
                  ["night", "Day / night", SunMoon],
                  ["follow", "Follow the sun", Sun],
                  ["rotate", "Idle rotation", Rotate3D],
                ] as const
              ).filter(([k]) => !flat || (k !== "follow" && k !== "rotate")).map(([k, name, Icon]) => (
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
        {!input.liveOnly && message && <span role="status" className="map-message">{message}</span>}
        {failure && (
          <span className="map-message">
            Map unavailable. Select an index in the directory.
          </span>
        )}
        {labels && <div ref={tags} className="map-tags">
          {tagMarkets.map(m => m?.quote && <button key={m.id} data-id={m.id} data-lat={m.lat} data-lng={m.lng}
            onClick={() => s.select(m.id)} aria-label={"Open " + m.indexName + " in " + m.name}
            title={m.name + " · " + m.quote.sessionDate}>
            <span>{shortName(m)}</span><b className={direction(metric.returns.get(m.id)!)}>{signed(metric.returns.get(m.id)!)}%</b>
          </button>)}
        </div>}
        <div className="zoom-tools">
          {(
            [
              [Plus, "Zoom in", () => controller.current?.zoom(0.86)],
              [Minus, "Zoom out", () => controller.current?.zoom(1.16)],
              [Scan, "Reset globe view", () => input.selected ? s.select(null) : controller.current?.home()],
              [
                s.rotate ? Pause : Play,
                s.rotate ? "Pause rotation" : "Resume rotation",
                () => s.toggle("rotate"),
              ],
            ] as const
          ).filter((_,i) => !flat || i !== 3).map(([Icon, title, click]) => (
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
        <button className="map-expand icon" aria-label={expanded ? "Exit expanded globe" : "Expand globe"}
          title={expanded ? "Exit expanded globe" : "Expand globe"} onClick={() => expand(!expanded)}>
          {expanded ? <Minimize2 size={16}/> : <Maximize2 size={16}/>}
        </button>
      </div>
      <div className="globe-legend" data-price-key>
        {input.liveOnly ? <>
          <span>Market hours</span>
          <span className="legend-key"><i style={{background: "var(--open-land)"}} /> Open now</span>
          <span className="legend-key"><i style={{background: "var(--land)"}} /> Other countries</span>
        </> : <>
        <span>{metric.period === "Day" ? lastClose ? "Last close change" : "Session change" : metric.period + " return"}</span>
        <Scale map limit={metric.limit}/>
        <span className="untracked" title="No price, stale price or missing history"><i style={{ background: "var(--no-quote)" }} />No return</span>
        <span className="untracked">
          <i />
          Untracked
        </span>
        </>}
        {!flat && !input.selected && !expanded && <button className="region-toggle" aria-expanded={breadth}
          onClick={() => showBreadth(!breadth)}><ChartNoAxesColumn size={16}/>Regional breadth<ChevronDown size={14}/></button>}
      </div>
      {!input.selected && !expanded && (flat || breadth) && <RegionalBreadth/>}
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
            className={hoveredReturn != null ? direction(hoveredReturn) : ""}
          >
            {hovered.quote ? number(hovered.quote.level) + " · " + (hoveredReturn != null ? signed(hoveredReturn) + "% " + metric.period : "No return") : "No quote"}
          </strong>
          {hovered.quote && (
            <small>{shortDate(hovered.quote.sessionDate)} · {hovered.quality}</small>
          )}
          </> : <span>{s.markets.some(m => m.country === hover.iso) ? "Outside current filters" : s.markets.length ? "No tracked listing" : "Market coverage pending"}</span>}
        </div>
      )}
    </section>
  );
}
