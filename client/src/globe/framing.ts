import { geoDistance, geoInterpolate } from "d3-geo";
import { rad, xyz, type Country, type GlobeInput } from "./geo";

export type View = { lat: number; lng: number; zoom: number };
export const overview: View = { lat: 27, lng: 44, zoom: 1 };
export const minZoom = 0.65;
export const maxZoom = 16000;
export const limitZoom = (zoom: number) => Math.min(maxZoom, Math.max(minZoom, zoom));
export function globeRadius(width: number, height: number) {
  // The toolbar and legend live outside the canvas. Leave the zoom controls clear.
  return Math.max(1, Math.min(width / 2 - 48, height * .465));
}

// The canvas fills its panel. Leave the space outside the sphere available for page scrolling.
export function allowPageScroll(canvas: HTMLCanvasElement, zoom: () => number) {
  canvas.addEventListener("wheel", (event) => {
    if (document.documentElement.scrollHeight <= innerHeight) return;
    const { left, top, width, height } = canvas.getBoundingClientRect();
    const distance = Math.hypot(event.clientX - left - width / 2, event.clientY - top - height / 2);
    if (distance > globeRadius(width, height) * zoom()) event.stopImmediatePropagation();
  }, { capture: true, passive: true });
}

type Vec = [number, number, number];
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export function worldView(input: Pick<GlobeInput, "liveOnly" | "markets" | "visible" | "region">): View {
  if (input.region) return {
    Americas: { lat: 10, lng: -84, zoom: 1 },
    Europe: { lat: 52, lng: 14, zoom: 2.4 },
    "Middle East & Africa": { lat: 6, lng: 30, zoom: 1.23 },
    "Asia-Pacific": { lat: 16, lng: 113, zoom: 1.03 },
  }[input.region];
  if (!input.liveOnly) return overview;
  const locations = new Map<string, { lat: number; lng: number; direction: Vec }>();
  for (const m of input.markets) {
    if (m.status === "LIVE" && input.visible.has(m.id) && !locations.has(m.country))
      locations.set(m.country, { lat: m.lat, lng: m.lng, direction: xyz(m.lat, m.lng, 1) });
  }
  // Score each facing direction on the sphere so nearby countries across the date line stay together.
  let best = overview, bestScore = 0;
  for (const candidate of locations.values()) {
    let score = 0;
    for (const other of locations.values())
      score += Math.max(0, dot(candidate.direction, other.direction)) ** 2;
    if (score > bestScore) {
      bestScore = score;
      best = { lat: candidate.lat, lng: candidate.lng, zoom: overview.zoom };
    }
  }
  return best;
}

export function countryView(country: Country, width: number, height: number): View {
  const polygons = country.geometry.type === "Polygon" ? [country.geometry.coordinates] : country.geometry.coordinates;
  const vertices: Vec[] = [];
  for (const [outer] of polygons)
    for (const [lng, lat] of outer) vertices.push(xyz(lat, lng, 1));

  // Start at the midpoint of the widest pair, including detached islands.
  const farthest = (from: Vec) => vertices.reduce((a, b) => dot(from, a) < dot(from, b) ? a : b);
  const a = farthest(vertices[0]), b = farthest(a);
  let center: Vec = [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  let lat = 0, lng = 0, extentX = 1, extentY = 1;
  for (let step = 0; step < 12; step++) {
    lat = Math.atan2(center[1], Math.hypot(center[0], center[2])) / rad;
    lng = Math.atan2(center[0], center[2]) / rad;
    const forward = xyz(lat, lng, 1), east = xyz(0, lng + 90, 1), north = xyz(lat + 90, lng, 1);
    let left = 1, right = -1, bottom = 1, top = -1;
    for (const v of vertices) {
      const x = dot(east, v), y = dot(north, v);
      left = Math.min(left, x); right = Math.max(right, x);
      bottom = Math.min(bottom, y); top = Math.max(top, y);
    }
    extentX = Math.max(-left, right);
    extentY = Math.max(-bottom, top);
    const x = (left + right) / 2, y = (bottom + top) / 2;
    if (Math.hypot(x, y) < 0.000001) break;
    const z = Math.sqrt(Math.max(0, 1 - x*x - y*y));
    center = [0, 1, 2].map(i => x * east[i] + y * north[i] + z * forward[i]) as Vec;
  }
  const radius = globeRadius(width, height);
  return { lat, lng, zoom: limitZoom(Math.min(width * 0.4 / extentX, height * 0.38 / extentY) / radius) };
}

export function viewFlight(from: View, to: View, reduced: boolean) {
  const start = performance.now();
  const arc = geoInterpolate([from.lng, from.lat], [to.lng, to.lat]);
  const distance = geoDistance([from.lng, from.lat], [to.lng, to.lat]);
  const transitZoom = Math.min(from.zoom, to.zoom, 2 / Math.max(0.0001, distance));
  return (now: number) => {
    const t = reduced ? 1 : Math.min(1, Math.max(0, (now - start) / 800));
    if (t === 1) return { view: to, done: true };
    const ease = t * t * (3 - 2 * t);
    const [lng, lat] = arc(ease);
    const logZoom = (1 - ease) * Math.log(from.zoom) + ease * Math.log(to.zoom);
    const dip = Math.sin(Math.PI * ease) ** 2;
    const zoom = Math.exp(logZoom * (1 - dip) + Math.log(transitZoom) * dip);
    return { view: { lng, lat, zoom }, done: false };
  };
}
