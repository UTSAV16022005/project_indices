import type { Market, Region } from "../../../shared/types";
import { priceStep, steps } from "../marketVisual";
import type { Metric } from "../MarketPeriod";
export interface Country {
  type: "Feature";
  properties: { iso: string; name: string };
  geometry: { type: "Polygon" | "MultiPolygon"; coordinates: any[] };
}
export const rad = Math.PI / 180;
export function xyz(
  lat: number,
  lng: number,
  r = 100,
): [number, number, number] {
  return [
    r * Math.cos(lat * rad) * Math.sin(lng * rad),
    r * Math.sin(lat * rad),
    r * Math.cos(lat * rad) * Math.cos(lng * rad),
  ];
}
const mapTokens = ["ocean", "map-edge", "land", "no-quote", "flat", "gain", "loss", "open-land", "map-line", "graticule", ...steps] as const;
export type MapColors = Record<(typeof mapTokens)[number], string>;
export function readMapColors(): MapColors {
  const style = getComputedStyle(document.documentElement);
  const { theme, palette } = document.documentElement.dataset;
  return Object.fromEntries(mapTokens.map(key => {
    const mapValue = theme !== "light" && palette !== "accessible" && /^(gain|loss)-/.test(key)
      ? style.getPropertyValue("--map-" + key).trim() : "";
    return [key, mapValue || style.getPropertyValue("--" + key).trim()];
  })) as MapColors;
}
export function color(m: Market | undefined, visible: boolean, liveOnly: boolean, palette: MapColors, metric?: Metric) {
  if (liveOnly) return visible && m?.status === "LIVE" ? palette["open-land"] : palette.land;
  if (!visible || !m) return palette.land;
  const value = metric ? metric.returns.get(m.id) : m.quote?.percent;
  if (value == null) return palette["no-quote"];
  return palette[priceStep(value * 2 / (metric?.limit ?? 2))];
}
export function solar(now = new Date()) {
  const utc = (now.getTime() / 86400000) % 1;
  const days =
    (now.getTime() - Date.UTC(now.getUTCFullYear(), 0, 1)) / 86400000;
  return {
    lat: 23.44 * Math.sin((2 * Math.PI * (days - 80)) / 365.2422),
    lng: 180 - 360 * utc,
  };
}
export type GlobeInput = {
  metric: Metric;
  liveOnly: boolean;
  region?: Region | null;
  markets: Market[];
  visible: Set<string>;
  accessible: boolean;
  night: boolean;
  selected: string | null;
  follow: boolean;
  rotate: boolean;
  light: boolean;
};
export type GlobeController = {
  update: (s: GlobeInput) => void;
  focus: (iso: string) => void;
  zoom: (factor: number) => void;
  home: () => void;
  dispose: () => void;
};
export type GlobeHandlers = {
  pick: (iso: string) => void;
  hover: (iso: string | null, x: number, y: number) => void;
  coords: (lat: number, lng: number, zoom: number) => void;
};
export function preferred(markets: Market[], visible: Set<string>, metric?: Metric) {
  const byCountry = new Map<string, Market>();
  const score = (m: Market) => {
    const value = metric?.returns.get(m.id);
    return value != null ? Math.abs(value) : m.quote ? -1 : -2;
  };
  for (const m of markets) {
    const prev = byCountry.get(m.country);
    if (!prev || (!visible.has(prev.id) && visible.has(m.id)) ||
      (visible.has(prev.id) === visible.has(m.id) && score(m) > score(prev)))
      byCountry.set(m.country, m);
  }
  return byCountry;
}
