import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import {
  color,
  readMapColors,
  preferred,
  solar,
  xyz,
  rad,
  type Country,
  type GlobeInput,
  type GlobeHandlers,
  type GlobeController,
} from "./geo";
import { countryAtlas, countryLocator } from "./countries";
import { allowPageScroll, countryView, globeRadius, limitZoom, minZoom, maxZoom, overview, worldView, viewFlight, type View } from "./framing";

export function renderGlobe(
  host: HTMLDivElement,
  features: Country[],
  input: GlobeInput,
  handlers: GlobeHandlers,
): GlobeController {
  const renderer = new T.WebGLRenderer({
    alpha: true,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(Math.max(devicePixelRatio, 1.3), 2));
  host.append(renderer.domElement);
  renderer.domElement.setAttribute(
    "aria-label",
    "Interactive world market globe",
  );
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-100, 100, 100, -100, 0.1, 1500);
  // A fixed country-ID texture lets every price change update a tiny palette
  // without rebuilding the geography or uploading another full-size world map.
  const width = innerWidth < 700 ? 2048 : 4096;
  const height = width / 2;
  const locate = countryLocator(features);
  // At atlas scale the high-resolution strokes can be sampled directly. Close
  // zoom switches to the vector mesh to retain a constant screen-space width.
  const strokeCanvas = document.createElement("canvas");
  strokeCanvas.width = width;
  strokeCanvas.height = height;
  const stroke = strokeCanvas.getContext("2d")!;
  stroke.lineWidth = width / 1800;
  stroke.lineJoin = "round";
  stroke.strokeStyle = "#fff";
  const lines: number[] = [];
  features.forEach((f) => {
    const polys =
      f.geometry.type === "Polygon"
        ? [f.geometry.coordinates]
        : f.geometry.coordinates;
    for (const poly of polys) {
      stroke.beginPath();
      for (const ring of poly as number[][][]) {
        ring.forEach(([lng, lat], j) => {
          const x = ((lng + 180) / 360) * width,
            y = ((90 - lat) / 180) * height;
          if (j === 0) {
            stroke.moveTo(x, y);
          } else {
            stroke.lineTo(x, y);
            const [plng, plat] = ring[j - 1],
              delta = ((lng - plng + 540) % 360) - 180;
            const n = Math.max(
              1,
              Math.ceil(Math.max(Math.abs(delta), Math.abs(lat - plat)) / 2),
            );
            for (let k = 0; k < n; k++)
              lines.push(
                ...xyz(
                  plat + ((lat - plat) * k) / n,
                  plng + (delta * k) / n,
                  100.065,
                ),
                ...xyz(
                  plat + ((lat - plat) * (k + 1)) / n,
                  plng + (delta * (k + 1)) / n,
                  100.065,
                ),
              );
          }
        });
        stroke.closePath();
      }
      stroke.stroke();
    }
  });
  const strokes = new T.CanvasTexture(strokeCanvas);
  const idMap = new T.DataTexture(countryAtlas(features, width, height), width, height, T.RedFormat);
  idMap.minFilter = idMap.magFilter = T.NearestFilter;
  idMap.generateMipmaps = false;
  idMap.needsUpdate = true;
  const tileSize = 1024;
  const detailMap = new T.DataTexture(new Uint8Array(tileSize * tileSize), tileSize, tileSize, T.RedFormat);
  detailMap.minFilter = detailMap.magFilter = T.NearestFilter;
  detailMap.needsUpdate = true;
  const colors = new Uint8Array(256 * 4).fill(255),
    target = colors.slice(),
    origin = colors.slice();
  const palette = new T.DataTexture(colors, 256, 1, T.RGBAFormat);
  palette.needsUpdate = true;
  // Natural Earth 1:50m relief is luminance data only. The country ID and
  // quote scale remain authoritative, including when the texture is unavailable.
  let reliefReady = false;
  const relief = new T.TextureLoader().load("/maps/relief.webp", () => {
    reliefReady = true;
    dirty = true;
  });
  const uniforms = {
    reliefMap: { value: relief },
    reliefMix: { value: 0 },
    ids: { value: idMap },
    detailIds: { value: detailMap },
    detailBounds: { value: new T.Vector4() },
    strokes: { value: strokes },
    useStrokeMap: { value: 1 },
    activeId: { value: -1 },
    highlight: { value: new T.Vector3() },
    palette: { value: palette },
    sun: { value: new T.Vector3() },
    night: { value: 0 },
    rimColor: { value: new T.Vector3() },
    gridColor: { value: new T.Vector3() },
    borderColor: { value: new T.Vector3() },
  };
  const mat = new T.ShaderMaterial({
    uniforms,
    vertexShader: `
 varying vec3 world;
 void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform sampler2D reliefMap; uniform float reliefMix; uniform sampler2D ids; uniform sampler2D detailIds; uniform vec4 detailBounds; uniform sampler2D palette; uniform sampler2D strokes; uniform float useStrokeMap; uniform vec3 sun; uniform float night; uniform vec3 gridColor; uniform vec3 rimColor; uniform vec3 borderColor; uniform float activeId; uniform vec3 highlight;
 varying vec3 world;
 float countryAt(vec2 mapUV){
 float id=floor(texture2D(ids,mapUV).r*255.+.5);
 if(detailBounds.z>0.){
   vec2 ll=mapUV*vec2(360.,180.)-vec2(180.,90.);
   vec2 tile=vec2(mod(ll.x-detailBounds.x+360.,360.),ll.y-detailBounds.y)/detailBounds.zw;
   if(all(greaterThanEqual(tile,vec2(0.))) && all(lessThan(tile,vec2(1.)))) id=floor(texture2D(detailIds,tile).r*255.+.5);
 }
 return id;
 }
 void main(){vec3 n=normalize(world); vec2 mapUV=vec2(atan(n.x,n.z)/6.28318530718+.5,asin(clamp(n.y,-1.,1.))/3.14159265359+.5);
 float id=countryAt(mapUV);
 vec3 fill=texture2D(palette,vec2((id+.5)/256.,.5)).rgb;
 vec2 cells=mapUV*vec2(24.,12.);
 vec2 distanceToLine=abs(fract(cells+.5)-.5)/max(fwidth(cells),vec2(.0001));
 float grid=1.-smoothstep(.15,1.,min(distanceToLine.x,distanceToLine.y));
 if(id<.5) fill=mix(fill,gridColor,grid*.40);
 else {
   float relief = texture2D(reliefMap,mapUV).r - .805;
   fill *= 1.+clamp(relief*1.85,-.24,.23)*reliefMix;
 }
 vec3 view=normalize(cameraPosition);
 vec3 right=normalize(vec3(view.z,0.,-view.x)+vec3(.00001,0.,0.));
 vec3 key=normalize(view+.65*cross(view,right)-.55*right);
 float facing=max(dot(n,view),0.);
 float shade=.58+.32*sqrt(facing)+.23*max(dot(n,key),0.);
 float dark=1.-night*.43*(1.-smoothstep(-.20,.20,dot(n,sun)));
 fill=mix(fill,borderColor,texture2D(strokes,mapUV).a*useStrokeMap);
 vec3 lit=fill*shade*dark;
 if(id>.5 && length(fill-borderColor)>.1) lit=mix(fill*dark,lit,.72);
 // A cool grazing light gives the ocean depth while keeping country fills legible.
 float limb = 1.-facing;
 if(id<.5) lit+=rimColor*(.07*pow(max(dot(n,key),0.),4.)+.23*pow(limb,2.));
 lit=mix(lit,rimColor,.18*pow(limb,3.)+.68*pow(limb,15.));
 // Keep the price colour intact and mark only the inside of the outline.
 vec2 dx=2.2*dFdx(mapUV), dy=2.2*dFdy(mapUV);
 if(abs(id-activeId)<.5){
   if(countryAt(mapUV+dx)!=id || countryAt(mapUV-dx)!=id ||
      countryAt(mapUV+dy)!=id || countryAt(mapUV-dy)!=id) lit=highlight;
 }
 gl_FragColor=vec4(lit,1.);}`,
  });
  const surface = new T.SphereGeometry(100, 180, 90);
  scene.add(new T.Mesh(surface, mat));
  const geometry = new T.BufferGeometry().setAttribute(
    "position",
    new T.Float32BufferAttribute(lines, 3),
  );
  const lineMat = new T.LineBasicMaterial({
    color: 0x191c1c,
    transparent: true,
    opacity: 0.83,
  });
  const outlines = new T.LineSegments(geometry, lineMat);
  scene.add(outlines);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.085;
  controls.enablePan = false;
  controls.minZoom = minZoom;
  controls.maxZoom = maxZoom;
  controls.zoomSpeed = 0.85;
  controls.autoRotateSpeed = 0.2;
  camera.position.set(...xyz(overview.lat, overview.lng, 385));
  controls.update();
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  let current = input,
    blend = 0,
    lastInput = performance.now(),
    flight: ReturnType<typeof viewFlight> | null = null,
    focused: Country | undefined,
    idleLocked = false,
    frame = 0,
    lastPaint = 0,
    slowSamples = 0,
    sampleStart = 0,
    lastSolar = 0,
    lastFollow = 0,
    dead = false,
    dirty = true;
  controls.addEventListener("change", () => {
    dirty = true;
  });
  controls.addEventListener("start", () => {
    flight = null;
    focused = undefined;
    lastInput = performance.now();
  });
  controls.addEventListener("end", () => {
    lastInput = performance.now();
  });
  const countryIds = new Map(features.map((f, i) => [f.properties.iso, i + 1]));
  let hoverIso: string | null = null;
  function highlight(iso: string | null) {
    hoverIso = iso;
    const selected = current.markets.find(m => m.id === current.selected)?.country ?? current.selected;
    uniforms.activeId.value = countryIds.get(iso ?? selected ?? "") ?? -1;
    dirty = true;
  }
  function update(s: GlobeInput) {
    if (current.selected && !s.selected) idleLocked = false;
    current = s;
    dirty = true;
    origin.set(colors);
    const by = preferred(s.markets, s.visible, s.metric);
    const set = (i: number, hex: string) => {
      const v = parseInt(hex.slice(1), 16);
      target.set([v >> 16, (v >> 8) & 255, v & 255, 255], i * 4);
    };
    const tokens = readMapColors();
    const rgb = (hex: string) => new T.Vector3(...[1,3,5].map(i => parseInt(hex.slice(i, i+2), 16) / 255));
    uniforms.highlight.value.copy(rgb(getComputedStyle(document.documentElement).getPropertyValue("--accent").trim()));
    highlight(hoverIso);
    uniforms.rimColor.value.copy(rgb(tokens["map-edge"]));
    uniforms.gridColor.value.copy(rgb(tokens.graticule));
    uniforms.borderColor.value.copy(rgb(tokens["map-line"]));
    lineMat.color.set(tokens["map-line"]);
    set(0, tokens.ocean);
    features.forEach((f, i) => {
      const m = by.get(f.properties.iso);
      set(i + 1, color(m, !!m && s.visible.has(m.id), s.liveOnly, tokens, s.metric));
    });
    blend = performance.now();
    uniforms.night.value = Number(s.night);
  }
  update(input);
  colors.set(target);
  palette.needsUpdate = true;
  const resize = new ResizeObserver(() => {
    const w = host.clientWidth,
      h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    dirty = true;
    const unit = 50 / globeRadius(w, h);
    camera.left = -w * unit;
    camera.right = w * unit;
    camera.top = h * unit;
    camera.bottom = -h * unit;
    if (focused) moveTo(countryView(focused, w, h));
    camera.updateProjectionMatrix();
  });
  resize.observe(host);
  const sphere = new T.Sphere(new T.Vector3(), 100),
    ray = new T.Raycaster(),
    mouse = new T.Vector2(),
    hit = new T.Vector3();
  function pick(e: MouseEvent) {
    const r = host.getBoundingClientRect();
    mouse.set(
      ((e.clientX - r.left) / r.width) * 2 - 1,
      1 - ((e.clientY - r.top) / r.height) * 2,
    );
    ray.setFromCamera(mouse, camera);
    if (!ray.ray.intersectSphere(sphere, hit)) return null;
    const lat = Math.asin(hit.y / 100) / rad,
      lng = Math.atan2(hit.x, hit.z) / rad;
    return locate(lng, lat);
  }
  let tap: { id: number; x: number; y: number } | null = null;
  const canvas = renderer.domElement;
  allowPageScroll(canvas, () => camera.zoom);
  canvas.onpointerdown = (e) => {
    highlight(null);
    tap = e.isPrimary && !tap ? { id: e.pointerId, x: e.clientX, y: e.clientY } : null;
    handlers.hover(null, 0, 0);
  };
  canvas.onpointerup = (e) => {
    if (tap?.id === e.pointerId && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 5) {
      const iso = pick(e);
      if (iso) handlers.pick(iso);
    }
    tap = null;
  };
  canvas.onpointercancel = () => { tap = null; };
  canvas.onpointermove = (e) => {
    lastInput = performance.now();
    if (e.buttons || e.pointerType === "touch") return;
    const iso = pick(e);
    if (iso !== hoverIso) highlight(iso);
    handlers.hover(iso, e.clientX, e.clientY);
  };
  canvas.onpointerleave = () => {
    highlight(null);
    handlers.hover(null, 0, 0);
  };
  function view(): View {
    return {
      lat: Math.atan2(camera.position.y, Math.hypot(camera.position.x, camera.position.z)) / rad,
      lng: Math.atan2(camera.position.x, camera.position.z) / rad,
      zoom: camera.zoom,
    };
  }
  function moveTo(to: View) {
    highlight(null);
    controls.autoRotate = false;
    // Clear residual drag inertia before an explicit country selection.
    controls.enableDamping = false;
    controls.update();
    controls.enableDamping = true;
    flight = viewFlight(view(), to, reduce.matches);
    lastInput = performance.now();
    handlers.hover(null, 0, 0);
    dirty = true;
  }
  let tileCenter: View | undefined;
  function updateDetail() {
    const bounds = uniforms.detailBounds.value;
    if (camera.zoom < 4) {
      bounds.z = 0;
      tileCenter = undefined;
      return;
    }
    const v = view();
    const w = host.clientWidth, h = host.clientHeight;
    const radius = globeRadius(w, h) * v.zoom;
    const spanY = Math.min(180, 2 * h / radius / rad);
    const spanX = Math.min(360, 2 * w / radius / rad / Math.max(0.025, Math.cos(v.lat * rad)));
    if (tileCenter && Math.abs(((v.lng - tileCenter.lng + 540) % 360) - 180) < bounds.z / 5 && Math.abs(v.lat - tileCenter.lat) < bounds.w / 5 &&
      spanX > bounds.z * 0.65 && spanX < bounds.z * 1.5 && spanY > bounds.w * 0.65 && spanY < bounds.w * 1.5) return;
    const west = v.lng - spanX / 2, south = Math.max(-90, Math.min(90 - spanY, v.lat - spanY / 2));
    detailMap.image.data.set(countryAtlas(features, tileSize, tileSize, [west, south, west + spanX, south + spanY]));
    detailMap.needsUpdate = true;
    bounds.set(west, south, spanX, spanY);
    tileCenter = v;
  }
  const draw = (now: number) => {
    if (dead) return;
    frame = requestAnimationFrame(draw);
    if (document.hidden) return;
    if (now - lastSolar > 60000 || !lastSolar) {
      const p = solar();
      uniforms.sun.value.set(...xyz(p.lat, p.lng, 1));
      lastSolar = now;
      if (current.night) dirty = true;
    }
    if (
      current.follow && !current.selected && !idleLocked && !flight &&
      !reduce.matches &&
      now - lastInput > 8000 &&
      now - lastFollow > 25000
    ) {
      const m = current.markets.find(
        (m) => m.status === "LIVE" && current.visible.has(m.id),
      );
      if (m) moveTo({ lat: m.lat, lng: m.lng, zoom: 1.15 });
      lastFollow = now;
    }
    if (flight) {
      const { view: next, done } = flight(now);
      camera.position.set(...xyz(next.lat, next.lng, 385));
      camera.zoom = next.zoom;
      camera.updateProjectionMatrix();
      if (done) {
        flight = null;
      }
      dirty = true;
    }
    controls.rotateSpeed = 0.6 / Math.max(1, camera.zoom);
    controls.autoRotate = current.rotate && !current.selected && !idleLocked && !reduce.matches && !flight && now - lastInput > 11000;
    controls.update();
    if (!dirty && !blend) return;
    dirty = false;
    if (blend) {
      const t = reduce.matches ? 1 : Math.min(1, (now - blend) / 160);
      for (let i = 0; i < colors.length; i++)
        colors[i] = origin[i] + (target[i] - origin[i]) * t;
      palette.needsUpdate = true;
      if (t === 1) blend = 0;
    }
    outlines.visible = camera.zoom > 1.65;
    if (!flight) updateDetail();
    uniforms.useStrokeMap.value = outlines.visible ? 0 : 1;
    // Keep interaction responsive on integrated GPUs. Limit fill rate only
    // after a sustained run of slow frames, never for an isolated data update.
    const delta = now - lastPaint;
    if (delta > 100 || !sampleStart) {
      sampleStart = now;
      slowSamples = 0;
    } else if (delta > 22) slowSamples++;
    if (now - sampleStart > 1800) {
      const ratio = renderer.getPixelRatio();
      if (slowSamples > 17 && ratio > 0.8)
        renderer.setPixelRatio(Math.max(0.8, ratio * 0.85));
      sampleStart = now;
      slowSamples = 0;
    }
    lastPaint = now;
    uniforms.reliefMix.value = reliefReady ? 1 : 0;
    renderer.render(scene, camera);
    const v = view();
    handlers.coords(v.lat, v.lng, v.zoom);
  };
  frame = requestAnimationFrame(draw);
  return {
    update,
    focus: (iso) => {
      focused = features.find(f => f.properties.iso === iso);
      if (!focused) return;
      idleLocked = true;
      moveTo(countryView(focused, host.clientWidth, host.clientHeight));
    },
    zoom: (factor) => {
      focused = undefined;
      flight = null;
      camera.zoom = limitZoom(camera.zoom / factor);
      camera.updateProjectionMatrix();
      lastInput = performance.now();
      dirty = true;
    },
    home: () => {
      focused = undefined;
      idleLocked = false;
      moveTo(worldView(current));
    },
    dispose: () => {
      dead = true;
      cancelAnimationFrame(frame);
      resize.disconnect();
      controls.dispose();
      surface.dispose();
      geometry.dispose();
      lineMat.dispose();
      strokes.dispose();
      relief.dispose();
      idMap.dispose();
      detailMap.dispose();
      palette.dispose();
      mat.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
