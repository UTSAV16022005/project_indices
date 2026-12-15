import { useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { bandLayout, type Axis, type Band, type DiagramData, type Group } from "./screenerData";

export type Interaction = {
  selected?: Group;
  active?: Group;
  preview: (key: string) => void;
  choose: (group: Group) => void;
};

function target(group: Group, interaction: Interaction, title = group.label) {
  const { selected, active, preview, choose } = interaction;
  const muted = active && !group.rows.some(m => active.rows.includes(m));
  return {
    "aria-label": title + ", " + group.rows.length + (group.rows.length === 1 ? " market" : " markets"),
    "aria-pressed": selected?.key === group.key,
    "data-emphasis": muted ? "dim" : active ? "highlight" : undefined,
    onPointerEnter: (e: React.PointerEvent) => { if (e.pointerType !== "touch") preview(group.key); },
    onPointerLeave: () => preview(""),
    onFocus: (e: React.FocusEvent) => { if (e.target.matches(":focus-visible")) preview(group.key); },
    onBlur: () => preview(""),
    onClick: () => choose(group),
  };
}

const pct = (part: number, total: number) => Math.round(100 * part / total) + "%";
const position = (x: number, y: number, color: string) => ({ left: x, top: y, "--ink": color }) as CSSProperties;
type Size = { width: number; height: number };

export function ScreenDiagrams({ data, interaction }: { data: DiagramData; interaction: Interaction }) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const box = ref.current!;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize({ width, height });
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, []);
  return <div className={"diagram-stage " + data.mode} ref={ref}>
    {!!size.width && (data.mode === "convergence"
      ? <Convergence data={data} interaction={interaction} {...size}/>
      : data.mode === "flow"
        ? <Flow data={data} interaction={interaction} {...size}/>
        : <Ribbons {...data} interaction={interaction} {...size}/>)}
  </div>;
}

function ribbonPath(xs: number[], ys: number[], thickness: number) {
  const half = thickness / 2;
  function curve(i: number, j: number, delta: number) {
    const mid = (xs[i] + xs[j]) / 2;
    return " C" + mid + " " + (ys[i]+delta) + " " + mid + " " + (ys[j]+delta) + " " + xs[j] + " " + (ys[j]+delta);
  }
  let d = "M" + xs[0] + " " + (ys[0]-half);
  for (let i = 1; i < xs.length; i++) d += curve(i-1, i, -half);
  d += " V" + (ys[ys.length-1]+half);
  for (let i = xs.length - 1; i > 0; i--) d += curve(i, i-1, half);
  return d + " Z";
}

function Ribbons({ axes, bands, width, height, interaction }: Size & {
  axes: Axis[]; bands: Band[]; interaction: Interaction;
}) {
  const alluvial = axes.length > 2;
  const small = width < 585;
  const tiny = width < 395;
  const margin = alluvial ? (tiny ? 35 : 53) : tiny ? 85 : small ? 106 : width < 740 ? 120 : 157;
  const bar = small ? 6 : 9;
  const xs = axes.map((_, i) => margin + (width - 2 * margin) * i / (axes.length - 1));
  const top = alluvial ? 31 : 0;
  const total = bands.reduce((n, b) => n + b.rows.length, 0);
  const { nodes, tracks } = bandLayout(axes, bands, height - top, alluvial ? 32 : small ? 48 : 51);
  function activate(e: KeyboardEvent, band: Band) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      interaction.choose(band);
    }
  }
  return <>
    <svg className="ribbons" width={width} height={height} role="group" aria-label={alluvial ? "Return paths" : "Region to return paths"}>
      <g transform={"translate(0," + top + ")"}>
        {bands.map(band => {
          const { ys, size } = tracks.get(band)!;
          return <path key={band.key} role="button" tabIndex={0} fill={band.color}
            className="ribbon" d={ribbonPath(xs, ys, size)} onKeyDown={e => activate(e, band)}
            {...target(band, interaction)}>
            <title>{band.label} · {band.rows.length} ({pct(band.rows.length, total)})</title>
          </path>;
        })}
        {/* Trace the entire path above intersections without stealing pointer or keyboard events. */}
        {interaction.active && bands.map(band => {
          if (!band.rows.some(m => interaction.active!.rows.includes(m))) return null;
          const { ys, size } = tracks.get(band)!;
          return <path key={"trace-"+band.key} aria-hidden pointerEvents="none" fill={band.color}
            fillOpacity={.94} stroke="var(--surface)" strokeWidth={.6} d={ribbonPath(xs, ys, size)}/>;
        })}
        {axes.map((axis, i) => axis.nodes.map(node => {
          const { y, size } = nodes.get(node)!;
          return <rect key={node.key} fill={node.color} x={xs[i]-bar/2} y={y-size/2} rx={Math.min(2,size/2)}
            width={bar} height={size} aria-hidden onClick={() => interaction.choose(node)}/>;
        }))}
      </g>
    </svg>
    {axes.map((axis, i) => <div key={axis.title}>
      {alluvial && <span className="axis-heading" style={{ left: xs[i] }}>{axis.title}</span>}
      {axis.nodes.map(node => {
        const { y } = nodes.get(node)!;
        const text = node.label === "Middle East & Africa" && width < 740 ? "ME & Africa" : node.label;
        return <button key={node.key} className={"axis-label " + (alluvial ? "stratum" : i ? "outcome" : "origin")}
          style={position(xs[i], y + top, node.color)} title={axis.title + " · " + node.label}
          {...target(node, interaction, axis.title + " " + node.label)}>
          <span>{text}</span>
          <b>{node.rows.length}{!alluvial && <small> · {pct(node.rows.length, total)}</small>}</b>
        </button>;
      })}
    </div>)}
  </>;
}

type ConvergenceModel = Extract<DiagramData, { mode: "convergence" }>;
function Convergence({ data, width, height, interaction }: Size & {data: ConvergenceModel; interaction: Interaction}) {
  const { groups, valid, rising, falling, center } = data;
  const small = width < 560;
  const radius = Math.min(small ? 56 : 84, height * .215, width * .16);
  const cx = width / 2, cy = height / 2;
  // Distribute up to three sources on the left and two on the right.
  // On narrow screens use two horizontal ranks instead.
  const first = Math.ceil(groups.length / 2);
  const sources = groups.map((g, i) => {
    const left = i < first;
    const count = left ? first : groups.length - first;
    const rank = i - (left ? 0 : first);
    const t = (rank + .5) / count;
    const x = small ? width * t : left ? 0 : width;
    const y = small ? left ? 0 : height : height * t;
    const source = small ? (left ? 78 : height - 78) : left ? 156 : width - 156;
    const d = small
      ? ["M", x, source, "C", x, (source+cy)/2, cx, (source+cy)/2, cx, cy]
      : ["M", source, y, "C", (source+cx)/2, y, (source+cx)/2, cy, cx, cy];
    return { g, x, y, d: d.join(" "), left };
  });
  const gain = 100 * rising.length / valid.length;
  const loss = 100 * falling.length / valid.length;
  return <>
    <svg width={width} height={height} aria-hidden>
      {sources.map(({g, d}) => <path key={g.key} d={d} stroke={g.color} fill="none"
        strokeWidth={2 + 28 * g.rows.length / valid.length} className="branch"
        onClick={() => interaction.choose(g)} data-emphasis={target(g, interaction)["data-emphasis"]}/>)}
      <g transform={"translate(" + cx + "," + cy + ") rotate(-90)"} strokeWidth={small ? 6 : 10}>
        <circle r={radius} fill="var(--surface)" stroke="var(--line)"/>
        <circle r={radius} fill="none" stroke="var(--gain)" pathLength="100" strokeDasharray={gain + " 100"}/>
        <circle r={radius} fill="none" stroke="var(--loss)" pathLength="100" strokeDasharray={loss + " 100"} strokeDashoffset={-gain}/>
      </g>
    </svg>
    {sources.map(({g, x, y, left}) => <button key={g.key} className="regional-share"
      style={{ ...position(x, y, g.color), transform: small ? "translate(-50%, " + (left ? "0" : "-100%") + ")" : "translate(" + (left ? "0" : "-100%") + ", -50%)",
        width: small ? Math.min(142, width / first - 4) : 156 }}
      {...target(g, interaction)}>
      <span>{small && g.label === "Middle East & Africa" ? "ME & Africa" : g.label}</span>
      <b>{pct(g.rising.length, g.rows.length)} up</b>
      <small>{g.rising.length} of {g.rows.length}</small>
    </button>)}
    <button className="overall-share" style={{left: cx, top: cy, width: radius * 1.86, height: radius * 1.86}}
      {...target(center, interaction)}>
      <b>{pct(rising.length, valid.length)}</b>
      <span>advancing</span>
      <small>{rising.length} of {valid.length}</small>
    </button>
  </>;
}

type FlowModel = Extract<DiagramData, { mode: "flow" }>;
function Flow({ data, interaction, width, height }: Size & { data: FlowModel; interaction: Interaction }) {
  const { root, branches } = data;
  const compact = width < 570;
  const block = Math.min(160, width * (compact ? .28 : .245));
  const xs = [block/2, width/2, width - block/2];
  const step = height / branches.reduce((sum, b) => sum + b.children.length, 0);
  let cursor = 0;
  const links: React.ReactNode[] = [], labels: React.ReactNode[] = [];
  function draw(group: Group, level: number, y: number, from?: number) {
    const x = xs[level];
    if (from != null) {
      const start = xs[level - 1] + block/2, end = x - block/2;
      const mid = (start + end) / 2;
      links.push(<g key={group.key} data-emphasis={target(group, interaction)["data-emphasis"]} strokeWidth={2} fill="none">
        <path d={["M",start,from,"H",mid,"V",y].join(" ")} stroke="var(--flat)"/>
        <path d={["M",mid,y,"H",end].join(" ")} stroke={group.color}/>
      </g>);
    }
    const content = <><span>{group.label}</span><b>{group.rows.length}</b>
      {!compact && <small>{pct(group.rows.length, root.rows.length)}</small>}</>;
    const props = { className: "flow-node", style: { ...position(x, y, group.color), width: block } };
    labels.push(level === 0 ? <div key={group.key} {...props}>{content}</div>
      : <button key={group.key} {...props} {...target(group, interaction)}>{content}</button>);
  }
  draw(root, 0, height/2);
  for (const { parent, children } of branches) {
    const middle = (cursor + children.length / 2) * step;
    draw(parent, 1, middle, height/2);
    for (const child of children) draw(child, 2, (cursor++ + .5) * step, middle);
  }
  return <><svg width={width} height={height} aria-hidden>{links}</svg>{labels}</>;
}
