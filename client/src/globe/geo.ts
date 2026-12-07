import type { Market } from "../../../shared/types";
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
const mapTokens = ["ocean", "land", "no-quote", "flat", "gain", "loss", "open-land", "map-line", "graticule"] as const;
export type MapColors = Record<(typeof mapTokens)[number], string>;
export function readMapColors(): MapColors {
  const style = getComputedStyle(document.documentElement);
  return Object.fromEntries(mapTokens.map(key => [key, style.getPropertyValue("--" + key).trim()])) as MapColors;
}
export function color(m: Market | undefined, visible: boolean, liveOnly: boolean, palette: MapColors) {
  if (liveOnly) return visible && m?.status === "LIVE" ? palette["open-land"] : palette.land;
  if (!visible || !m) return palette.land;
  if (!m.quote) return palette["no-quote"];
  const change = m.quote.percent;
  if (!change) return palette.flat;
  const end = palette[change > 0 ? "gain" : "loss"];
  const intensity = 0.24 + 0.76 * Math.min(1, Math.abs(change) / 3);
  return "#" + [1, 3, 5].map(start => {
    const channel = (hex: string) => parseInt(hex.slice(start, start + 2), 16);
    return Math.round(channel(palette.flat) + (channel(end) - channel(palette.flat)) * intensity).toString(16).padStart(2, "0");
  }).join("");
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
  liveOnly: boolean;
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
  coords: (lat: number, lng: number) => void;
};
export function preferred(markets: Market[], visible: Set<string>) {
  const byCountry = new Map<string, Market>();
  for (const m of markets)
    if (
      !byCountry.has(m.country) ||
      (!visible.has(byCountry.get(m.country)!.id) && visible.has(m.id))
    )
      byCountry.set(m.country, m);
  return byCountry;
}
