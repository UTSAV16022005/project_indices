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
export const sessionPalette = { open: "#32b88f", accessibleOpen: "#458bd6", other: "#d2dcda" };
export const oceanColor = "#eff6f2";
export function color(
  m: Market | undefined,
  accessible: boolean,
  visible: boolean,
  liveOnly = false,
) {
  if (liveOnly) return visible && m?.status === "LIVE"
    ? (accessible ? sessionPalette.accessibleOpen : sessionPalette.open) : sessionPalette.other;
  if (!visible || !m) return "#f2f2f2";
  if (!m.quote) return "#b5c5cf";
  const p = m.quote.percent;
  const neutral = [224, 232, 222];
  const target =
    p >= 0
      ? accessible
        ? [39, 132, 237]
        : [15, 183, 109]
      : accessible
        ? [236, 136, 37]
        : [224, 70, 75];
  const t =
    (0.15 + 0.85 * Math.min(1, Math.abs(p) / 3)) *
    (m.status === "LIVE" ? 1 : 0.73);
  return (
    "#" +
    neutral
      .map((v, i) =>
        Math.round(v + (target[i] - v) * t)
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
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
