import { globeRadius, type View } from "./framing";
import { rad } from "./geo";
import { mapTransform } from "./atlas";

// Offset the callouts from each exchange to leave small countries clickable.
const offsets: Record<string, [number,number]> = {
  usa:[-52,28], bra:[34,18], ind:[-4,42], gbr:[-72,-22], deu:[32,-36],
  jpn:[16,-42], chn:[-14,-34], zaf:[-44,18], aus:[-42,26], can:[-48,-44],
  sau:[-12,36], mex:[-30,30], sgp:[35,25], ken:[20,25],
};
export function mapLabels(container: HTMLElement, view: View) {
  const w = container.clientWidth, h = container.clientHeight;
  const { pixel } = mapTransform(w,h,view);
  const boxes: {x:number; y:number; width:number; height:number}[] = [];
  const labels = Array.from(container.children as HTMLCollectionOf<HTMLButtonElement>);
  const sizes = labels.map(el => [el.offsetWidth, el.offsetHeight]);
  labels.forEach((label, i) => {
    const [a,b] = pixel(Number(label.dataset.lng),Number(label.dataset.lat));
    const [width,height] = sizes[i];
    const [dx,dy] = offsets[label.dataset.id!] ?? [0,-30];
    const x = Math.min(w - width/2-9, Math.max(width/2+9, a+dx));
    const y = Math.min(h-height/2-12, Math.max(height/2+8, b+dy));
    const visible = boxes.length < (w < 500 ? 3 : w < 720 ? 5 : 9) &&
      a>0 && a<w && b>0 && b<h && view.zoom<6 &&
      !(x+width/2 > w-53 && Math.abs(y-h/2)<94) &&
      !boxes.some(box=>Math.abs(box.x-x)<(width+box.width)/2+11 && Math.abs(box.y-y)<(height+box.height)/2+13);
    label.style.visibility = visible ? "visible" : "hidden";
    if (!visible) return;
    boxes.push({x,y,width,height});
    label.style.transform = "translate(" + Math.round(x-width/2) + "px," + Math.round(y-height/2) + "px)";
    label.style.setProperty("--distance", Math.hypot(b-y,a-x) + "px");
    label.style.setProperty("--angle", Math.atan2(b-y,a-x) + "rad");
  });
}

// Project each exchange to both renderers' orthographic surface. Put labels
// in the margins of the sphere, with a leader back to the actual exchange.
export function projectLabels(container: HTMLElement, view: View) {
  const w = container.clientWidth, h = container.clientHeight;
  const r = globeRadius(w, h) * view.zoom;
  const phi = view.lat * rad;
  const compact = w < 600;
  const limit = compact ? 2 : h < 370 ? 4 : 6;
  const boxes: {x: number; y: number; width: number; height: number}[] = [];
  const labels = Array.from(container.children as HTMLCollectionOf<HTMLButtonElement>);
  const widths = labels.map(label => label.offsetWidth);
  const heights = labels.map(label => label.offsetHeight);
  labels.forEach((label, i) => {
    const lat = Number(label.dataset.lat) * rad;
    const delta = (Number(label.dataset.lng) - view.lng) * rad;
    const z = Math.cos(lat) * Math.cos(delta);
    const facing = Math.sin(lat) * Math.sin(phi) + z * Math.cos(phi);
    const x = w/2 + r * Math.cos(lat) * Math.sin(delta);
    const y = h/2 - r * (Math.sin(lat) * Math.cos(phi) - z * Math.sin(phi));
    const width = widths[i];
    const height = heights[i];
    const side = x > w / 2 ? 1 : -1;
    const gap = height + (compact ? 10 : 22);
    const pad = compact ? 7 : 15;
    let visible = false;
    if (boxes.length < limit && facing > .28 && view.zoom <= 1.45 && y >= 0 && y <= h) {
      const outward = y < h/2 ? -1 : 1;
      for (const step of [0, .55, 1, -.55, -1, 1.6, -1.6, 2.3]) {
        const cy = Math.round(Math.max(height/2+pad, Math.min(h-height/2-pad, y + outward*gap*step)));
        const dy = Math.max(0, Math.abs(cy - h/2) - height/2);
        const edge = Math.sqrt(Math.max(0, r*r - dy*dy));
        const rail = side > 0 && Math.abs(cy - h/2) < 80 + height/2;
        const expand = side > 0 && cy + height/2 > h - 46;
        const available = w/2 - width - (rail || expand ? 56 : pad);
        // When a phone has no side gutter, use the corners first.
        if (available < edge + 5 && Math.abs(step) < 1.6) continue;
        const offset = Math.min(available, Math.max(edge + 22, r * .89));
        const cx = Math.round(w/2 + side * (offset + width/2));
        if (offset < 0 || cy - height/2 < 0 || cy + height/2 > h ||
          boxes.some(b => Math.abs(b.x - cx) < (b.width+width)/2 + 12 && Math.abs(b.y - cy) < (b.height+height)/2 + 14)) continue;
        boxes.push({x:cx, y:cy, width, height});
        label.style.transform = "translate(" + Math.round(cx-width/2) + "px," + Math.round(cy-height/2) + "px)";
        label.style.setProperty("--distance", Math.hypot(y-cy,x-cx) + "px");
        label.style.setProperty("--angle", Math.atan2(y-cy,x-cx) + "rad");
        visible = true;
        break;
      }
    }
    label.style.visibility = visible ? "visible" : "hidden";
  });
}
