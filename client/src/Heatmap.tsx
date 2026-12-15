import { useState, type CSSProperties } from "react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import type { Market } from "../../shared/types";
import { displayRegion, regionTokens, regionStyle, priceStep, sessionLabels } from "./marketVisual";
import { Scale, ChangePill } from "./MarketMarks";
import { useStore } from "./state";
import { shortName, signed } from "./format";
import { Flag } from "./Directory";
import { Page, useResource, type Period, type Returns } from "./Page";
import { marketUrl } from "./urls";
import { limits } from "./MarketPeriod";
import { change } from "./screenerData";

export function Heatmap() {
  const markets = useStore((s) => s.markets);
  const [region, setRegion] = useState(""),
    [group, setGroup] = useState("Region"),
    [flags, setFlags] = useState(true);
  const [showMissing, setShowMissing] = useState(false);
  const [expanded, setExpanded] = useState<string[]>([]);
  const [metric, setMetric] = useState<"Day" | Period>("Day");
  const history = useResource<Returns>("/api/returns", 60000);
  const filtered = markets.filter((m) => !region || region === displayRegion(m));
  const periods = ["1W", "1M", "YTD"] as const;
  const value = (m: Market) => change(m, metric, history.data);
  const available = (p: Period) => filtered.some(m => change(m,p,history.data) != null);
  const groups = new Map<string, typeof filtered>();
  for (const m of filtered) {
    const key = group === "Region" ? displayRegion(m) : sessionLabels[m.status];
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(m);
  }
  const tile = (m: Market) => {
    const n = value(m);
    const label = shortName(m);
    const code = label.length <= 23 && label !== m.name ? label : m.symbol || m.exchange;
    const Signal = n == null || n === 0 ? Minus : n > 0 ? ArrowUpRight : ArrowDownRight;
    return <a key={m.id} href={marketUrl(m.id)}
      className={"heat-tile" + (m.status === "LIVE" ? "" : " hatched")}
      style={{ "--tile": n == null ? "var(--raised)" : "var(--" + priceStep(n * 2 / limits[metric]) + ")" } as CSSProperties}
      title={[m.name, m.indexName, metric + " " + (n == null ? "unavailable" : signed(n) + "%"), sessionLabels[m.status]].join(" · ")}>
      <strong>{flags && <Flag m={m} />}{m.name}</strong>
      <span className="tile-code">{code}</span>
      <b className="tile-number">{n != null && <Signal size={19} strokeWidth={2.4} aria-hidden/>}
        {m.quality === "Stale" ? "Stale" : n == null ? "—" : signed(n) + "%"}
      </b>
    </a>;
  };
  return (
    <Page subtitle="Largest moves first in each group. Arrows show direction and stronger colours show larger moves.">
      <div className="controls heat-tools">
        <label>
          Region
          <select value={region} onChange={(e) => setRegion(e.target.value)}>
            <option value="">All regions</option>
            {Object.keys(regionTokens).map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
        <label>
          Metric
          <select
            value={metric}
            onChange={(e) => setMetric(e.target.value as typeof metric)}
          >
            <option>Day</option>
            {periods.map((p) => (
              <option key={p} disabled={!available(p)}>
                {p}
              </option>
            ))}
          </select>
        </label>
        <label>
          Group by
          <select value={group} onChange={(e) => setGroup(e.target.value)}>
            <option>Region</option>
            <option>Status</option>
          </select>
        </label>
        <label>
          <input
            type="checkbox"
            checked={flags}
            onChange={(e) => setFlags(e.target.checked)}
          />
          Show flags
        </label>
        <label><input type="checkbox" checked={showMissing} onChange={e => setShowMissing(e.target.checked)} />Show markets without quotes</label>
      </div>
      <div className="heat-key"><Scale limit={limits[metric]}/><span className="hatch-key"/>Outside live session</div>
      <div className="heat-groups">
      {[...groups].sort(([a], [b]) => group === "Region"
        ? Object.keys(regionTokens).indexOf(a) - Object.keys(regionTokens).indexOf(b)
        : a.localeCompare(b)).map(([key, items]) => {
        const sorted = [...items].sort((a,b) => Math.abs(value(b) ?? 0) - Math.abs(value(a) ?? 0) || a.name.localeCompare(b.name));
        const shown = sorted.filter(m => value(m) != null);
        const missing = sorted.filter(m => value(m) == null);
        const open = showMissing || expanded.includes(key);
        const average = shown.length ? shown.reduce((sum,m) => sum + value(m)!, 0) / shown.length : null;
        const up = shown.filter(m => value(m)! > 0).length;
        const down = shown.filter(m => value(m)! < 0).length;
        return <section className="heat-group" data-small={(open ? items : shown).length <= 6 || undefined} key={key}>
          <header style={regionStyle(group === "Region" ? items[0] : undefined)}>
            <h2>{key}</h2><span>{shown.length} of {items.length} with returns</span>
            {!!shown.length && <span className="heat-breadth">
              <b className="up">{up} up</b>
              <span>{shown.length-up-down} flat</span>
              <b className="down">{down} down</b>
            </span>}
            {average !== null && <span className="group-mean">Average <ChangePill value={average}/></span>}
          </header>
          {shown.length > 0 && <div className="tile-grid">{shown.map(tile)}</div>}
          {missing.length > 0 && <>
            <button className="missing-toggle" aria-expanded={open} disabled={showMissing}
              onClick={() => setExpanded(open ? expanded.filter(v => v !== key) : [...expanded, key])}>
              <span aria-hidden="true">{open ? "−" : "+"}</span> {metric === "Day" ? "No quote or stale" : "No " + metric + " return"} ({missing.length})
            </button>
            {open && <div className="tile-grid missing-grid">{missing.map(tile)}</div>}
          </>}
        </section>;
      })}
      </div>
      {!groups.size && <p className="empty-panel">No tracked indices in this region. <button onClick={() => setRegion("")}>View all regions</button></p>}
      <p className="note">Tiles have equal area because market-cap data is unavailable.{" "}
        {history.error ? "Historical returns could not be loaded." : periods.some(p => !available(p)) ? "Unavailable periods need more dated price observations." : ""}
      </p>
    </Page>
  );
}
