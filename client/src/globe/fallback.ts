import { geoGraticule, geoOrthographic, geoPath } from "d3-geo";
import {
  color,
  oceanColor,
  preferred,
  solar,
  type Country,
  type GlobeInput,
  type GlobeHandlers,
  type GlobeController,
} from "./geo";
import { geoCircle } from "d3-geo";
import { countryLocator } from "./countries";
import { countryView, globeRadius, limitZoom, worldView, viewFlight, type View } from "./framing";
// Orthographic Canvas fallback for browsers without a WebGL2 context.
export function renderFallback(
  host: HTMLDivElement,
  features: Country[],
  s: GlobeInput,
  h: GlobeHandlers,
): GlobeController {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-label", "Interactive world market globe");
  const graticule = geoGraticule().step([15, 15])();
  host.append(canvas);
  const ctx = canvas.getContext("2d")!;
  const projection = geoOrthographic(),
    path = geoPath(projection, ctx);
  let lat = 24,
    lng = 31,
    zoom = 1,
    last = performance.now(),
    timer = 0,
    dirty = true,
    dragged = false,
    down = false;
  const locate = countryLocator(features);
  let focused: Country | undefined;
  let flight: ReturnType<typeof viewFlight> | null = null;
  let idleLocked = false;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  function moveTo(to: View) {
    flight = viewFlight({ lng, lat, zoom }, to, reduce.matches);
    last = performance.now();
    h.hover(null, 0, 0);
  }
  function interrupt() {
    focused = undefined;
    flight = null;
    last = performance.now();
  }
  const touches = new Map<number, [number, number]>();
  let pinch = 0;
  function draw() {
    const w = host.clientWidth,
      ht = host.clientHeight,
      r = globeRadius(w, ht) * zoom;
    const scale = Math.min(devicePixelRatio, 1.5);
    if (
      canvas.width !== Math.round(w * scale) ||
      canvas.height !== Math.round(ht * scale)
    ) {
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(ht * scale);
    }
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, w, ht);
    projection
      .translate([w / 2, ht / 2])
      .clipExtent([[0, 0], [w, ht]])
      .scale(r)
      .rotate([-lng, -lat]);
    ctx.beginPath();
    path({ type: "Sphere" });
    ctx.fillStyle = oceanColor;
    ctx.fill();
    ctx.beginPath();
    path(graticule);
    ctx.strokeStyle = "#668e804c";
    ctx.lineWidth = 0.75;
    ctx.stroke();
    const by = preferred(s.markets, s.visible);
    for (const f of features) {
      ctx.beginPath();
      path(f as never);
      const m = by.get(f.properties.iso);
      ctx.fillStyle = color(m, s.accessible, !!m && s.visible.has(m.id), s.liveOnly);
      ctx.fill();
      ctx.lineWidth = 0.6;
      ctx.strokeStyle = "#292c2d";
      ctx.stroke();
    }
    if (s.night) {
      const p = solar();
      ctx.beginPath();
      path(
        geoCircle()
          .center([p.lng + 180, -p.lat])
          .radius(90)(),
      );
      ctx.fillStyle = "#11192844";
      ctx.fill();
    }
    const gradient = ctx.createRadialGradient(
      w / 2 - r * 0.2,
      ht / 2 - r * 0.2,
      r * 0.45,
      w / 2,
      ht / 2,
      r,
    );
    gradient.addColorStop(0, "#151e2500");
    gradient.addColorStop(0.68, "#22423a12");
    gradient.addColorStop(1, "#17352e4d");
    ctx.beginPath();
    path({ type: "Sphere" });
    ctx.fillStyle = gradient;
    ctx.fill();
    h.coords(lat, lng);
  }
  const tick = (now: number) => {
    timer = requestAnimationFrame(tick);
    if (document.hidden) return;
    if (flight) {
      const { view, done } = flight(now);
      ({ lat, lng, zoom } = view);
      dirty = true;
      if (done) flight = null;
    }
    if (!flight && !idleLocked && !s.selected && !down && !reduce.matches && performance.now() - last > 11000) {
      if (s.follow) {
        const m = s.markets.find(
          (m) => m.status === "LIVE" && s.visible.has(m.id),
        );
        if (m) {
          lng += (((m.lng - lng + 540) % 360) - 180) * 0.004;
          lat += (m.lat - lat) * 0.004;
          dirty = true;
        }
      } else if (s.rotate) {
        lng += 0.025;
        dirty = true;
      }
    }
    if (dirty) {
      draw();
      dirty = false;
    }
  };
  timer = requestAnimationFrame(tick);
  const resize = new ResizeObserver(() => {
    dirty = true;
    if (focused) moveTo(countryView(focused, host.clientWidth, host.clientHeight));
  });
  resize.observe(host);
  const point = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect(),
      p: [number, number] = [e.clientX - r.left, e.clientY - r.top];
    if (
      Math.hypot(
        p[0] - projection.translate()[0],
        p[1] - projection.translate()[1],
      ) > projection.scale()
    )
      return null;
    const coords = projection.invert?.(p);
    return coords ? locate(coords[0], coords[1]) : null;
  };
  canvas.onpointerdown = (e) => {
    interrupt();
    canvas.setPointerCapture(e.pointerId);
    touches.set(e.pointerId, [e.clientX, e.clientY]);
    down = true;
    dragged = touches.size > 1;
    last = performance.now();
    h.hover(null, 0, 0);
  };
  canvas.onpointermove = (e) => {
    const old = touches.get(e.pointerId);
    if (!old) {
      last = performance.now();
      if (e.pointerType !== "touch") h.hover(point(e), e.clientX, e.clientY);
      return;
    }
    const dx = e.clientX - old[0],
      dy = e.clientY - old[1];
    touches.set(e.pointerId, [e.clientX, e.clientY]);
    if (touches.size === 2) {
      const [a, b] = [...touches.values()],
        dist = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch) zoom = limitZoom(zoom * dist / pinch);
      pinch = dist;
      dragged = true;
    } else {
      lng -= (dx * 0.32) / zoom;
      lat = Math.max(-84, Math.min(84, lat + (dy * 0.32) / zoom));
      dragged ||= Math.abs(dx) + Math.abs(dy) > 1;
    }
    dirty = true;
  };
  canvas.onpointerup = (e) => {
    if (!dragged) {
      const iso = point(e);
      if (iso) h.pick(iso);
    }
    touches.delete(e.pointerId);
    down = touches.size > 0;
    pinch = 0;
    last = performance.now();
  };
  canvas.onpointercancel = (e) => {
    touches.delete(e.pointerId);
    down = touches.size > 0;
    dragged = true;
    pinch = 0;
  };
  canvas.onpointerleave = () => h.hover(null, 0, 0);
  canvas.onwheel = (e) => {
    e.preventDefault();
    interrupt();
    zoom = limitZoom(zoom * Math.exp(-e.deltaY * 0.001));
    dirty = true;
  };
  return {
    update: (next) => {
      if (s.selected && !next.selected) idleLocked = false;
      s = next;
      dirty = true;
    },
    focus: (iso) => {
      focused = features.find(f => f.properties.iso === iso);
      if (!focused) return;
      idleLocked = true;
      moveTo(countryView(focused, host.clientWidth, host.clientHeight));
    },
    zoom: (factor) => {
      interrupt();
      zoom = limitZoom(zoom / factor);
      dirty = true;
    },
    home: () => {
      focused = undefined;
      idleLocked = false;
        moveTo(worldView(s));
    },
    dispose: () => {
      cancelAnimationFrame(timer);
      resize.disconnect();
      canvas.remove();
    },
  };
}
