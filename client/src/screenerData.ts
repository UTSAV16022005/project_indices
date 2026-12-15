import type { Market } from "../../shared/types";
import type { Returns } from "./Page";
import { displayRegion, regionTokens } from "./marketVisual";

export const periods = ["Day", "1W", "1M", "YTD"] as const;
export type Horizon = typeof periods[number];
export type Diagram = "sankey" | "alluvial" | "convergence" | "flow";
export type Group = { key: string; label: string; color: string; rows: Market[] };
export type Band = Group & { stops: Group[] };
export type Axis = { title: string; nodes: Group[] };

export function change(m: Market, period: Horizon, history?: Returns) {
  if (!m.quote || m.quality === "Stale") return null;
  const value = period === "Day" ? m.quote.percent : history?.[m.id]?.[period];
  return value != null && Number.isFinite(value) ? value : null;
}

function movement(m: Market, period: Horizon, history?: Returns) {
  const value = change(m, period, history);
  if (value == null) return !m.quote ? "No quote" : m.quality === "Stale" ? "Stale" : "No history";
  return value > 0 ? "Up" : value < 0 ? "Down" : "Flat";
}

type Category = [string, string];
const outcomes: Category[] = [
  ["Up", "gain"], ["Flat", "secondary"], ["Down", "loss"],
  ["Stale", "status-lunch"], ["No history", "status-holiday"], ["No quote", "muted"],
];
const regions: Category[] = Object.entries(regionTokens).map(([r, token]) => [r, "region-" + token]);

function partition(rows: Market[], title: string, categories: Category[], classify: (m: Market) => string): Axis {
  const nodes = categories.map(([label, token]) => ({
    key: title + "." + label, label, color: "var(--" + token + ")",
    rows: rows.filter(m => classify(m) === label),
  })).filter(node => node.rows.length);
  return { title, nodes };
}

// Each ribbon carries one exact cohort through every axis. A pairwise join
// could imply paths between time horizons that no individual market follows.
export function ribbons(rows: Market[], period: Horizon, history: Returns | undefined, alluvial: boolean) {
  const performance = (p: Horizon) => partition(rows, p, outcomes, m => movement(m, p, history));
  const axes = alluvial ? periods.map(performance)
    : [partition(rows, "Region", regions, displayRegion), performance(period)];
  const cohorts = new Map<string, Band>();
  const membership = axes.map(axis => new Map(axis.nodes.flatMap(n => n.rows.map(m => [m, n] as const))));
  for (const m of rows) {
    const stops = membership.map(byMarket => byMarket.get(m)!);
    const key = stops.map(s => s.key).join("/");
    if (!cohorts.has(key)) cohorts.set(key, {
      key, stops, color: stops[alluvial ? 0 : 1].color, rows: [],
      label: stops.map((s, i) => (alluvial ? axes[i].title + " " : "") + s.label).join(" → "),
    });
    cohorts.get(key)!.rows.push(m);
  }
  const bands = Array.from(cohorts.values());
  if (!alluvial) orderRegions(axes[0], axes[1], bands);
  return { axes, bands };
}

// A crossing between two wide bands obscures more paths than a crossing
// between two small ones. Sort just the five origins, keeping outcomes fixed.
function orderRegions(origin: Axis, outcome: Axis, bands: Band[]) {
  const weights = origin.nodes.map(node => outcome.nodes.map(end =>
    bands.find(b => b.stops[0] === node && b.stops[1] === end)?.rows.length ?? 0));
  const crossings = weights.map(left => weights.map(right =>
    left.reduce((sum, count, i) => sum + count * right.slice(0,i).reduce((a,b) => a+b, 0), 0)));
  let best: number[] = [], cost = Infinity;
  function visit(order: number[], remaining: number[], score: number) {
    if (score >= cost) return;
    if (!remaining.length) {
      best = order;
      cost = score;
      return;
    }
    for (const n of remaining)
      visit([...order, n], remaining.filter(i => i !== n), score + order.reduce((s, i) => s + crossings[i][n], 0));
  }
  visit([], origin.nodes.map((_, i) => i), 0);
  origin.nodes = best.map(i => origin.nodes[i]);
}

// One common scale preserves the width of each cohort at every stop.
// Reserve space around very thin nodes so labels stay readable.
export function bandLayout(axes: Axis[], bands: Band[], height: number, minLabel: number) {
  const maxNodes = Math.max(...axes.map(a => a.nodes.length));
  const gap = height < 350 ? 5 : 8;
  minLabel = Math.min(minLabel, height / maxNodes - gap);
  const total = bands.reduce((n, b) => n + b.rows.length, 0);
  const used = (nodes: Group[], scale: number) =>
    nodes.reduce((sum, n) => sum + Math.max(minLabel, n.rows.length * scale), 0) + gap * (nodes.length - 1);
  const largest = Math.max(1, ...axes.flatMap(a => a.nodes.map(n => n.rows.length)));
  let lo = 0, hi = Math.min(44, height / Math.max(1, total), height * .6 / largest);
  for (let i = 0; i < 20; i++) {
    const mid = (lo + hi) / 2;
    if (axes.every(axis => used(axis.nodes, mid) <= height)) lo = mid;
    else hi = mid;
  }
  const nodes = new Map<Group, { y: number; size: number }>();
  const tracks = new Map(bands.map(b => [b, { ys: [] as number[], size: b.rows.length * lo }]));
  axes.forEach(({ nodes: axis }, i) => {
    const extra = (height - used(axis, lo)) / axis.length;
    let top = extra / 2;
    // Respect neighbours' vertical order, then break ties by distance.
    const order = axes.map((_, j) => j).sort((a, b) => Math.abs(a - i) - Math.abs(b - i));
    for (const node of axis) {
      const size = node.rows.length * lo;
      const center = top + Math.max(size, minLabel) / 2;
      nodes.set(node, { y: center, size });
      let cursor = center - size / 2;
      const sections = bands.filter(b => b.stops[i] === node).sort((a, b) => {
        for (const j of order) {
          const diff = axes[j].nodes.indexOf(a.stops[j]) - axes[j].nodes.indexOf(b.stops[j]);
          if (diff) return diff;
        }
        return 0;
      });
      for (const band of sections) {
        const track = tracks.get(band)!;
        track.ys.push(cursor + track.size / 2);
        cursor += track.size;
      }
      top += Math.max(size, minLabel) + gap + extra;
    }
  });
  return { nodes, tracks };
}

export function breadth(rows: Market[], period: Horizon, history?: Returns) {
  function counts(entries: Market[]) {
    const valid = entries.filter(m => change(m, period, history) != null);
    const rising = valid.filter(m => change(m, period, history)! > 0);
    const falling = valid.filter(m => change(m, period, history)! < 0);
    return { valid, rising, falling };
  }
  const overall = counts(rows);
  const groups = partition(overall.valid, "Region", regions, displayRegion).nodes.map(g => ({
    ...g, ...counts(g.rows),
  }));
  return { ...overall, groups };
}

export function coverageTree(rows: Market[]) {
  const root: Group = { key: "all", label: "All markets", color: "var(--secondary)", rows };
  const branches = partition(rows, "Coverage", [["Quoted", "series-1"], ["No quote", "muted"]],
    m => m.quote ? "Quoted" : "No quote").nodes.map(parent => {
    const children = parent.label === "Quoted"
      ? partition(parent.rows, "Day", outcomes, m => movement(m, "Day")).nodes
      : partition(parent.rows, "Gap", [["Awaiting quote", "status-lunch"], ["No feed", "muted"], ["No benchmark", "status-holiday"]],
          m => m.feedAvailable ? "Awaiting quote" : m.indexName.startsWith("Equity listings") ? "No benchmark" : "No feed").nodes;
    return { parent, children };
  });
  return { root, branches };
}

export function diagramData(mode: Diagram, rows: Market[], period: Horizon, history?: Returns) {
  if (mode === "flow") {
    const tree = coverageTree(rows);
    return { mode, ...tree, choices: tree.branches.flatMap(b => [b.parent, ...b.children]) };
  }
  if (mode === "convergence") {
    const stats = breadth(rows, period, history);
    const center: Group = { key: "valid", label: "All valid returns", color: "var(--text)", rows: stats.valid };
    return { mode, ...stats, center, choices: [center, ...stats.groups] };
  }
  const model = ribbons(rows, period, history, mode === "alluvial");
  return { mode, ...model, choices: [...model.axes.flatMap(a => a.nodes), ...model.bands] };
}
export type DiagramData = ReturnType<typeof diagramData>;
