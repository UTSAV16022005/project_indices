import { useEffect, useRef, useState } from "react";
import {
  createChart,
  ColorType,
  LineSeries,
  LineStyle,
  CrosshairMode,
} from "lightweight-charts";
import { useStore } from "./state";
import { Page } from "./Page";
import { dailyReturns, correlation, type Bar } from "./comparison";
import { shortName, number } from "./format";
import { X } from "lucide-react";
import { ChangePill } from "./MarketMarks";

const ranges = ["1M", "6M", "YTD", "1Y"];
const initial = new URLSearchParams(location.search);
type Series = { id: string; bars: Bar[]; error?: string };
const tones = ["--series-1", "--series-2", "--series-3", "--series-4", "--series-5"];
function Chart({ data, inspect }: { data: Series[]; inspect: (day: string) => void }) {
  const host = useRef<HTMLDivElement>(null),
    light = useStore((s) => s.light);
  useEffect(() => {
    if (!host.current) return;
    const css = getComputedStyle(document.documentElement),
      token = (k: string) => css.getPropertyValue(k).trim();
    const chart = createChart(host.current, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: token("--surface") },
        textColor: token("--secondary"),
        fontSize: 13,
        fontFamily: token("--font"),
        attributionLogo: true,
      },
      rightPriceScale: { borderColor: token("--line"), scaleMargins: { top: .11, bottom: .11 } },
      timeScale: { borderColor: token("--line"), rightOffset: 1 },
      crosshair: { mode: CrosshairMode.Normal, vertLine: { color: token("--muted") }, horzLine: { color: token("--muted") } },
      grid: {
        vertLines: { visible: false },
        horzLines: { color: token("--rule") },
      },
    });
    let baseline = false;
    data.forEach(({ bars }, i) => {
      if (bars.length < 2) return;
      const line = chart.addSeries(LineSeries, {
        lastValueVisible: false,
        color: token(tones[i]),
        lineStyle: LineStyle.Solid,
        lineWidth: 3,
        crosshairMarkerRadius: 5,
        priceLineVisible: false,
      });
      if (!baseline) {
        line.createPriceLine({ price: 100, color: token("--muted"), lineStyle: LineStyle.Dashed,
          lineWidth: 1, axisLabelVisible: false });
        baseline = true;
      }
      line.setData(
        bars.map((b) => ({
          time: b.day,
          value: (b.close / bars[0].close) * 100,
        })),
      );
    });
    chart.subscribeCrosshairMove(({time}) => {
      if (typeof time === "string") inspect(time);
      else if (time && typeof time === "object") {
        inspect([time.year, String(time.month).padStart(2,"0"), String(time.day).padStart(2,"0")].join("-"));
      } else inspect("");
    });
    chart.timeScale().fitContent();
    return () => chart.remove();
  }, [data, light, inspect]);
  return (
    <div
      ref={host}
      aria-label="Relative index performance chart"
      className="compare-plot"
    />
  );
}
export function Compare() {
  const markets = useStore((s) => s.markets);
  const [ids, setIds] = useState(() =>
    [
      ...new Set(
        (initial.get("compare") ?? "usa,jpn,ind")
          .split(",")
          .filter((v) => /^[a-z0-9_-]{1,80}$/.test(v)),
      ),
    ].slice(0, 5),
  );
  const [range, setRange] = useState(
    ranges.includes(initial.get("range") || "") ? initial.get("range")! : "1M",
  );
  const [day, inspect] = useState("");
  const [series, setSeries] = useState<Series[] | null>(null);
  useEffect(() => {
    const url = new URL(location.href);
    url.searchParams.set("compare", ids.join(","));
    url.searchParams.set("range", range);
    history.replaceState(null, "", url);
    const abort = new AbortController();
    inspect("");
    setSeries(null);
    void Promise.all(
      ids.map(async (id) => {
        try {
          const r = await fetch(
            "/api/markets/" + id + "/history?range=" + range,
            { signal: abort.signal },
          );
          if (!r.ok) throw Error("History request failed (" + r.status + ")");
          return { id, bars: (await r.json()).bars as Bar[] };
        } catch (e) {
          return { id, bars: [], error: (e as Error).message };
        }
      }),
    ).then((data) => {
      if (!abort.signal.aborted) setSeries(data);
    });
    return () => abort.abort();
  }, [ids, range]);
  const label = (id: string) => {
    const m = markets.find((m) => m.id === id);
    return m ? shortName(m) : id;
  };
  const returns = series?.map((s) => dailyReturns(s.bars, markets.find(m => m.id === s.id))) ?? [];
  const chartable = series?.some(s => s.bars.length >= 2);
  return (
    <Page subtitle="Compare up to five indices. Each line starts at 100 on its first available day.">
      <div className="comparison">
        <section className="relative-chart">
          <header>
            <h2>Relative performance</h2>
            <div className="horizons" role="group" aria-label="Chart range">
              {ranges.map(r => <button aria-pressed={range === r} key={r} onClick={() => setRange(r)}>{r}</button>)}
            </div>
          </header>
          {!ids.length ? <p className="diagram-state">Choose an index to start comparing returns.</p>
          : !series ? <p className="diagram-state" role="status">Loading daily observations…</p>
          : chartable ? <Chart data={series} inspect={inspect}/>
          : <p className="diagram-state">No history to chart. Try another range or index. Each line needs two dated prices.</p>}
        </section>
        <section className="performance-panel">
          <header><h2>{day || "Observed return"}</h2><span>{day ? "Since first close" : range}</span></header>
          <div className="series-legend">
            {ids.map((id, i) => {
              const item = series?.find(s => s.id === id);
              const bars = item?.bars ?? [];
              const last = day ? bars.find(b => b.day === day) : bars.at(-1);
              const change = bars.length >= 2 && last ? (last.close / bars[0].close - 1) * 100 : null;
              return <div key={id} className="performance-row">
                <i className="series-key" style={{background: "var(" + tones[i] + ")"}}/>
                <strong>{label(id)}</strong>
                {change !== null ? <ChangePill value={change}/> : <span>—</span>}
                <button aria-label={"Remove " + label(id)} onClick={() => setIds(ids.filter(x => x !== id))}><X size={16}/></button>
                <small>{!item ? "Loading…" : item.error ?? (bars.length < 2 ? "Insufficient history" :
                  !last ? "No close on this day" : day ? "Close " + number(last.close) + " · Rebased " + number(100*last.close/bars[0].close) :
                  bars[0].day + " – " + last.day)}</small>
              </div>;
            })}
          </div>
          <div className="controls">
            <label>
              Add index
              <select value="" disabled={ids.length >= 5}
                onChange={e => { if (e.target.value) setIds([...ids, e.target.value]); }}>
                <option value="">{ids.length >= 5 ? "Remove one to add another" : "Choose an index"}</option>
                {markets.filter(m => !ids.includes(m.id)).map(m =>
                  <option key={m.id} value={m.id}>{m.name} · {m.indexName}</option>)}
              </select>
            </label>
          </div>
        </section>
      </div>
      <p className="note">The dashed line marks 100. Move across the chart to inspect daily closes.{" "}
        TradingView Lightweight Charts™ · Copyright © 2026 <a href="https://www.tradingview.com/">TradingView, Inc.</a>
      </p>
      {series && ids.length >= 2 && <>
        <h2>Correlation of daily returns</h2>
        <div className="wide-table correlation-table">
          <table className="market-table">
            <thead>
              <tr>
                <th>Index</th>
                {ids.map(id => <th className="num" key={id}>{label(id)}</th>)}
              </tr>
            </thead>
            <tbody>
              {series.map((s, i) => (
                <tr key={s.id}>
                  <th><i className="series-key" style={{background: "var(" + tones[i] + ")"}}/>{label(s.id)}</th>
                  {returns.map((r, j) => {
                    const value = correlation(returns[i], r);
                    return <td className="num" key={j} style={value == null || i === j ? undefined : {
                      background: "color-mix(in srgb, var(--series-" + (value >= 0 ? "1" : "2") + ") " + Math.round(Math.abs(value)*18) + "%, var(--surface))"
                    }}>{value?.toFixed(2) ?? "—"}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="note">+1 means the indices moved together, −1 means they moved in opposite directions. A dash means there were too few matching daily returns with variation.</p>
      </>}
    </Page>
  );
}
