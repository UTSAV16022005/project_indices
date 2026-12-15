import { geoNaturalEarth1, geoPath, geoGraticule, geoCircle } from "d3-geo";
import { color, preferred, readMapColors, solar, type Country, type GlobeHandlers, type GlobeInput, type GlobeController } from "./geo";
import { countryLocator } from "./countries";
import type { View } from "./framing";

// A single projection for the drawing, inverse hit test and HTML labels.
// Preproject the Natural Earth data once. Panning only moves the canvas transform.
const project = geoNaturalEarth1().translate([0, 0]).scale(1);
const initial = { lat: 14, lng: 0, zoom: 1 };
const regionViews = {
  Americas: { lat: 14, lng: -86, zoom: 1.08 },
  Europe: { lat: 52, lng: 17, zoom: 3.45 },
  "Asia-Pacific": { lat: 14, lng: 111, zoom: 1.22 },
  "Middle East & Africa": { lat: 3, lng: 32, zoom: 1.68 },
};

export function mapTransform(width: number, height: number, view: View) {
  const scale = Math.min(width / 5.58, height / 2.53) * view.zoom;
  const center = project([view.lng, view.lat])!;
  const x = width / 2 - scale * center[0], y = height / 2 - scale * center[1];
  return {
    x, y, scale,
    pixel(lng: number, lat: number) {
      const [a, b] = project([lng, lat])!;
      return [x + a * scale, y + b * scale];
    },
    location(px: number, py: number) {
      if (!scale) return null;
      const p: [number, number] = [(px - x) / scale, (py - y) / scale];
      const coord = project.invert!(p);
      if (!coord || Math.abs(coord[1]) > 90 || Math.abs(coord[0]) > 180) return null;
      const actual = project(coord)!;
      return Math.hypot(actual[0]-p[0],actual[1]-p[1]) < .00001 ? coord : null;
    },
  };
}

type Bounds = {left:number; right:number; top:number; bottom:number};
function extend(a: Bounds, b: Bounds): Bounds {
  return {left:Math.min(a.left,b.left),right:Math.max(a.right,b.right),
    top:Math.min(a.top,b.top),bottom:Math.max(a.bottom,b.bottom)};
}
// Remote dependencies and islands across the date line should not put the
// camera over another continent. Keep nearby islands in the same framing.
export function focusBounds(pieces: Bounds[]) {
  const area = (p: Bounds) => (p.right-p.left)*(p.bottom-p.top);
  const main = pieces.reduce((a,b) => area(a) > area(b) ? a : b);
  const span = Math.max(.12, main.right-main.left, main.bottom-main.top);
  return pieces.reduce((box,p) => {
    const union = extend(main,p);
    return union.right-union.left <= 1.42*span && union.bottom-union.top <= 1.42*span
      ? extend(box,p) : box;
  },main);
}

function shape(feature: Country) {
  const polygons = feature.geometry.type === "Polygon" ? [feature.geometry.coordinates] : feature.geometry.coordinates;
  const outline = new Path2D();
  const pieces: Bounds[] = [];
  for (const polygon of polygons) for (const ring of polygon) {
    let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
    for (let i = 0; i < ring.length; i++) {
      const [x, y] = project(ring[i])!;
      if (!i) outline.moveTo(x,y); else outline.lineTo(x,y);
      left = Math.min(left, x); right = Math.max(right, x);
      top = Math.min(top, y); bottom = Math.max(bottom, y);
    }
    outline.closePath();
    if (ring === polygon[0]) pieces.push({left,right,top,bottom});
  }
  return { outline, ...pieces.reduce(extend), focus:focusBounds(pieces), iso: feature.properties.iso };
}

// Natural Earth I is linear in longitude along each parallel. Project each
// terrain scanline once and use its luminance only for the relief shading.
function terrain(image: HTMLImageElement) {
  const raster = document.createElement("canvas");
  const unit = 420, pole = project([0,-90])![1];
  raster.width = Math.ceil(unit*5.6);
  raster.height = Math.ceil(pole*2*unit);
  const ctx = raster.getContext("2d", {willReadFrequently:true})!;
  for (let y=0; y<raster.height; y++) {
    const latitude = project.invert!([0,(y+.5-raster.height/2)/unit])![1];
    const half = project([180,latitude])![0]*unit;
    ctx.drawImage(image,0,(90-latitude)*image.height/180,image.width,1,raster.width/2-half,y,2*half,1);
  }
  const pixels = ctx.getImageData(0,0,raster.width,raster.height);
  for (let i=0; i<pixels.data.length; i+=4) {
    const delta = pixels.data[i]-205;
    pixels.data[i] = pixels.data[i+1] = pixels.data[i+2] = delta < 0 ? 0 : 255;
    pixels.data[i+3] = Math.min(1,pixels.data[i+3]/255) * Math.min(53,Math.abs(delta)*(delta<0 ? 1.5 : .65));
  }
  ctx.putImageData(pixels,0,0);
  return {raster, unit};
}

export function renderAtlas(host: HTMLDivElement, features: Country[], state: GlobeInput, h: GlobeHandlers): GlobeController {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-label", "Interactive world market map");
  // Keep the complex country paths off the GPU's compositing surface.
  // Pointer movements only need a cached base and one additional outline.
  const ctx = canvas.getContext("2d")!;
  const base = document.createElement("canvas");
  const paint = base.getContext("2d",{willReadFrequently:true})!;
  host.append(canvas);
  const shapes = features.map(shape);
  const locate = countryLocator(features);
  const grid = geoGraticule().step([30, 20])();
  let relief: ReturnType<typeof terrain> | undefined;
  const image = new Image();
  image.onload = () => { relief = terrain(image); schedule(); };
  image.src = "/maps/relief.webp";
  let view = initial, palette = readMapColors(), frame = 0;
  let hover: string | null = null, focused: string | undefined;
  let moving: ((now: number) => void) | null = null;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const pointers = new Map<number, [number,number]>();
  let moved = false;
  function transform() { return mapTransform(host.clientWidth, host.clientHeight, view); }
  let redraw = true;
  function schedule(rebuild = true) {
    if (rebuild) redraw = true;
    if (!frame) frame = requestAnimationFrame(draw);
  }
  function draw(time: number) {
    frame = 0;
    if (moving) redraw = true;
    moving?.(time);
    if (moving) schedule();
    const w = host.clientWidth, ht = host.clientHeight;
    if (!w || !ht) return;
    const res = Math.min(2, Math.max(1.25, devicePixelRatio));
    if (canvas.width !== Math.round(w*res)) canvas.width = Math.round(w*res);
    if (canvas.height !== Math.round(ht*res)) canvas.height = Math.round(ht*res);
    const {x, y, scale} = transform();
    if (redraw) {
      if (base.width !== canvas.width) base.width = canvas.width;
      if (base.height !== canvas.height) base.height = canvas.height;
      drawBase(paint, res, w, ht, x, y, scale);
      redraw = false;
      h.coords(view.lat, view.lng, view.zoom);
    }
    ctx.resetTransform();
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(base,0,0);
    ctx.setTransform(scale*res,0,0,scale*res,x*res,y*res);
    const selected = state.markets.find(m => m.id === state.selected)?.country ?? state.selected;
    for (const part of shapes) if (part.iso === selected || part.iso === hover) {
      ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue("--accent");
      ctx.lineWidth = 2 / scale;
      ctx.lineJoin = "round";
      ctx.stroke(part.outline);
    }
  }
  function drawBase(ctx: CanvasRenderingContext2D, res:number, w:number, ht:number, x:number, y:number, scale:number) {
    ctx.setTransform(res,0,0,res,0,0);
    ctx.clearRect(0,0,w,ht);
    ctx.translate(x,y);
    ctx.scale(scale,scale);
    const path = geoPath(project, ctx);
    ctx.beginPath();
    path(grid);
    ctx.lineWidth = .7 / scale;
    ctx.strokeStyle = palette.graticule;
    ctx.stroke();
    ctx.lineJoin = "round";
    const byCountry = preferred(state.markets, state.visible, state.metric);
    for (const part of shapes) {
      if (x + part.right*scale < 0 || x + part.left*scale > w ||
          y + part.bottom*scale < 0 || y + part.top*scale > ht) continue;
      const m = byCountry.get(part.iso);
      ctx.fillStyle = color(m, !!m && state.visible.has(m.id), state.liveOnly, palette, state.metric);
      ctx.fill(part.outline, "evenodd");
      ctx.lineWidth = .86 / scale;
      ctx.strokeStyle = palette["map-line"];
      ctx.stroke(part.outline);
    }
    if (relief && view.zoom < 10 && !state.liveOnly) {
      const {raster,unit} = relief;
      ctx.save();
      ctx.globalCompositeOperation = "source-atop";
      ctx.globalAlpha = Math.min(.88, (10-view.zoom)/4);
      ctx.drawImage(raster,-raster.width/(2*unit),-raster.height/(2*unit),raster.width/unit,raster.height/unit);
      ctx.restore();
    }
    if (state.night) {
      const sun = solar();
      ctx.beginPath();
      path(geoCircle().center([sun.lng + 180, -sun.lat]).radius(90)());
      ctx.fillStyle = "rgba(15,22,40,.35)";
      ctx.fill();
    }
  }
  function fly(to: View, instant = false) {
    hover = null;
    h.hover(null,0,0);
    const start = performance.now(), from = view;
    if (instant || motion.matches) { moving = null; view = to; }
    else moving = now => {
      const t = Math.min(1, Math.max(0, (now-start)/450));
      const k = t*t*(3 - 2*t);
      view = {lat:from.lat + (to.lat-from.lat)*k, lng:from.lng + (to.lng-from.lng)*k,
        zoom:from.zoom * Math.pow(to.zoom / from.zoom, k)};
      if (t === 1) moving = null;
    };
    schedule();
  }
  function home() {
    focused = undefined;
    fly(state.region ? regionViews[state.region] : initial);
  }
  function focus(iso: string, instant = false) {
    const f = shapes.find(part => part.iso === iso)?.focus;
    if (!f) return;
    focused = iso;
    const center = project.invert!([(f.left+f.right)/2,(f.top+f.bottom)/2]);
    if (!center) return;
    const w = host.clientWidth, ht = host.clientHeight;
    const scale = mapTransform(w,ht,initial).scale;
    if (!scale) return;
    const zoom = .79 * Math.min(w/(f.right-f.left),ht/(f.bottom-f.top)) / scale;
    fly({lat:center[1], lng:center[0], zoom:Math.min(3000,Math.max(1,zoom))}, instant);
  }
  const resize = new ResizeObserver(() => { if (focused) focus(focused, true); else schedule(); });
  resize.observe(host);

  function hit(e: PointerEvent) {
    const box = canvas.getBoundingClientRect();
    const coord = transform().location(e.clientX-box.left, e.clientY-box.top);
    return coord && locate(...coord);
  }
  function zoom(factor: number, px = host.clientWidth/2, py = host.clientHeight/2) {
    focused = undefined;
    moving = null;
    const next = Math.min(3000, Math.max(.85, view.zoom/factor));
    const dx = px-host.clientWidth/2, dy = py-host.clientHeight/2;
    const c = transform().location(px - dx*view.zoom/next, py - dy*view.zoom/next);
    view = next <= 1 ? {...initial, zoom:next} :
      {lat:c?.[1] ?? view.lat, lng:c?.[0] ?? view.lng, zoom:next};
    leave();
    schedule();
  }
  function leave() {
    hover = null;
    h.hover(null,0,0);
    schedule(false);
  }
  canvas.onpointerdown = e => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, [e.clientX,e.clientY]);
    moved = pointers.size > 1;
    leave();
  };
  canvas.onpointermove = e => {
    const prev = pointers.get(e.pointerId);
    if (!prev) {
      if (e.pointerType === "touch" || moving) return;
      const iso = hit(e);
      if (iso !== hover) schedule(false);
      hover = iso;
      canvas.style.cursor = iso ? "pointer" : "grab";
      h.hover(iso,e.clientX,e.clientY);
      return;
    }
    const dx = e.clientX-prev[0], dy = e.clientY-prev[1];
    if (!moved && Math.hypot(dx,dy)<4) return;
    moved = true;
    moving = null;
    focused = undefined;
    if (pointers.size === 2) {
      const other = Array.from(pointers.values()).find(p => p !== prev)!;
      const old = Math.hypot(prev[0]-other[0],prev[1]-other[1]);
      const dist = Math.hypot(e.clientX-other[0],e.clientY-other[1]);
      if (dist && old) zoom(old/dist);
    } else {
      const c = transform().location(host.clientWidth/2-dx, host.clientHeight/2-dy);
      if (c) view = { ...view, lng:c[0], lat:c[1] };
      schedule();
    }
    pointers.set(e.pointerId, [e.clientX,e.clientY]);
  };
  canvas.onpointerup = e => {
    if (!moved && pointers.has(e.pointerId)) {
      const iso = hit(e);
      if (iso) h.pick(iso);
    }
    pointers.delete(e.pointerId);
  };
  canvas.onpointercancel = e => { pointers.delete(e.pointerId); };
  canvas.onpointerleave = leave;
  canvas.onwheel = e => {
    if (e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    zoom(Math.exp(Math.max(-.24,Math.min(.24,e.deltaY*.0015))),e.offsetX,e.offsetY);
  };
  schedule();
  return {home, focus, zoom, update(next) { state = next; palette = readMapColors(); schedule(); },
    dispose() { image.onload = null; resize.disconnect(); cancelAnimationFrame(frame); canvas.remove(); }};
}
