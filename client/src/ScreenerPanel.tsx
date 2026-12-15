import { memo, useState } from "react";
import { ArrowRight, ArrowUpDown, MousePointer2, X } from "lucide-react";
import type { Market } from "../../shared/types";
import { Flag } from "./Directory";
import { ChangePill } from "./MarketMarks";
import { direction, shortName, signed } from "./format";
import { marketUrl } from "./urls";
import type { Returns } from "./Page";
import { ScreenDiagrams, type Interaction } from "./ScreenDiagrams";
import { change, periods, type DiagramData, type Group, type Horizon } from "./screenerData";

export type ScreenData = {
  data: DiagramData;
  rows: Market[];
  selected?: Group;
  period: Horizon;
  history: { data?: Returns; error?: string };
  update: (values: Record<string, string>) => void;
};

function describe(data: DiagramData, group: Group) {
  if (data.mode === "alluvial") {
    const axis = data.axes.find(a => a.nodes.includes(group));
    if (axis) return axis.title + " · " + group.label;
  }
  return group.label;
}

const MarketResults = memo(function MarketResults({ data, rows, selected, period, history, update, preview }:
  ScreenData & { preview: Interaction["preview"] }) {
  const [sort, setSort] = useState("moves");
  const paths: Group[] = data.mode === "convergence" ? data.groups :
    data.mode === "flow" ? data.branches.flatMap(b => b.children) : data.bands;
  const byMarket = new Map(paths.flatMap(group => group.rows.map(m => [m.id, group.key] as const)));
  const read = (m: Market) => change(m, period, history.data);
  const sorted = [...rows].sort((a, b) => {
    if (sort !== "name") {
      const x = read(a), y = read(b);
      if (x == null || y == null) return Number(x == null) - Number(y == null);
      const d = sort === "moves" ? Math.abs(y)-Math.abs(x) : sort === "up" ? y-x : x-y;
      if (d) return d;
    }
    return a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
  });
  return <aside className="screen-results" aria-label="Matching markets">
    <header>
      <h2 aria-live="polite">Markets <span>{rows.length}</span></h2>
      <label className="result-order"><ArrowUpDown size={14} aria-hidden/>
        <select aria-label="Sort matching markets" value={sort} onChange={e => setSort(e.target.value)}>
          <option value="moves">Largest moves</option>
          <option value="up">Highest first</option>
          <option value="down">Lowest first</option>
          <option value="name">Country A–Z</option>
        </select>
      </label>
    </header>
    {selected && <button className="clear-cohort" onClick={() => update({focus:""})} aria-label="Clear selection">
      <span>{describe(data, selected)}</span><X size={15} aria-hidden/>
    </button>}
    <div className="result-label"><span>Index / country</span><span>{period} change</span></div>
    <div className="result-scroll" key={sort + (selected?.key || "")}>
      {sorted.map(m => {
        const value = read(m);
        const name = shortName(m);
        const missing = !m.quote ? "No quote" : m.quality === "Stale" ? "Stale" :
          history.error ? "Unavailable" : !history.data ? "Loading…" : "No history";
        const trace = () => preview(byMarket.get(m.id) || "");
        return <a key={m.id} href={marketUrl(m.id)} aria-label={m.indexName} aria-describedby={"quote-" + m.id}
          onPointerEnter={e => { if (e.pointerType !== "touch") trace(); }} onPointerLeave={() => preview("")}
          onFocus={trace} onBlur={() => preview("")}
          title={m.name + " · " + m.indexName + " · " + (m.quality || missing)}>
          <Flag m={m}/>
          <span className="result-name"><strong>{name}</strong><span>{m.name}</span></span>
          <span id={"quote-" + m.id}>
            <span className="sr-only">{m.name}, {period} </span>
            {value != null ? <ChangePill value={value}/> : <span className="no-return">{missing}</span>}
          </span>
          {data.mode === "alluvial" && <span className="result-periods">
            {periods.slice(1).map(p => {
              const result = change(m,p,history.data);
              return <span key={p}>{p} <b className={result == null ? "" : direction(result)}>
                {result == null ? "—" : signed(result) + "%"}
              </b></span>;
            })}
          </span>}
        </a>;
      })}
    </div>
  </aside>;
});

export function ScreenerPanel(props: ScreenData) {
  const { data, period, history, selected, update, rows } = props;
  const [hover, preview] = useState("");
  const active = data.choices.find(g => g.key === hover) ?? selected;
  function choose(group: Group) {
    preview("");
    update({ focus: selected?.key === group.key ? "" : group.key });
  }
  const interaction: Interaction = { selected, active, choose, preview };
  const usesHistory = data.mode === "alluvial" || period !== "Day";
  const total = rows.length;
  const scope = data.mode === "convergence" ? data.valid : rows;
  const heading = {
    sankey: <>Region <ArrowRight size={16} aria-hidden/> Price direction</>,
    alluvial: "Returns across periods",
    convergence: "Regional breadth",
    flow: "Quote coverage",
  }[data.mode];
  const note = {
    sankey: "Wider ribbons represent more markets. Select a path to filter the list, or hover over an index to trace its path.",
    alluvial: "Ribbon colour follows the day’s move. Width counts markets with the same pattern. A dash means no return data.",
    convergence: data.mode === "convergence" && data.valid.length > 0 && <>
      <strong className="up">{data.rising.length} up</strong> · <strong className="down">{data.falling.length} down</strong> · {data.valid.length - data.rising.length - data.falling.length} flat.
      {" "}Each valid market counts once.</>,
    flow: "Follow each branch to see price direction or why a quote is missing.",
  }[data.mode];
  return <div className="screen-panels" onKeyDown={e => {
    if (e.key === "Escape" && selected) { preview(""); update({focus:""}); }
  }}>
    <section className="screen-chart" aria-label={data.mode + " diagram"}>
      <header>
        <h2>{heading}</h2>
        {(data.mode === "sankey" || data.mode === "convergence") &&
          <div className="horizons" role="group" aria-label="Return period">
            {periods.map(p => <button key={p} aria-pressed={period === p}
              onClick={() => update({period: p === "Day" ? "" : p})}>{p}</button>)}
          </div>}
      </header>
      {usesHistory && !history.data ?
        <div className="diagram-state" role="status">{history.error
          ? <>Historical returns are unavailable. Retrying in a minute.
              <button onClick={() => update({view:"sankey", period:""})}>Show day changes</button></>
          : "Loading historical returns…"}</div>
      : !scope.length ? <div className="diagram-state" role="status">
          No usable {period} returns for these markets. Stale and missing prices are excluded.
          <button onClick={() => update({view:"flow"})}>Check quote coverage</button>
        </div> : <ScreenDiagrams data={data} interaction={interaction}/>}
      <footer>
        <MousePointer2 size={15} aria-hidden/>
        {active ? <span><strong>{describe(data, active)}</strong> · {active.rows.length} of {scope.length} markets
          {data.mode === "sankey" && <span className="path-examples"> · {active.rows.slice(0, 3).map(shortName).join(", ")}{active.rows.length > 3 ? "…" : ""}</span>}
        </span> : <span>{note}
          {data.mode === "convergence" && total !== scope.length && <> {total - scope.length} excluded.</>}
        </span>}
        {selected && <button onClick={() => update({focus:""})}>Clear</button>}
      </footer>
    </section>
    <MarketResults {...props} preview={preview} rows={selected?.rows || (scope.length ? scope : rows)}/>
  </div>;
}
