import { useEffect, useRef, useState } from "react";
import {
  createChart,
  ColorType,
  LineSeries,
  type LineStyle,
} from "lightweight-charts";
import { useStore } from "./state";
import { Page } from "./Page";
import { dailyReturns, correlation, type Bar } from "./comparison";
import { shortName, signed } from "./format";

const ranges = ["1M", "6M", "YTD", "1Y"];
const initial = new URLSearchParams(location.search);
type Series = { id: string; bars: Bar[]; error?: string };
const tones = ["--accent", "--text", "--muted", "--secondary", "--flat"];
function Chart({ data }: { data: Series[] }) {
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
        attributionLogo: true,
      },
      grid: {
        vertLines: { color: token("--rule") },
        horzLines: { color: token("--rule") },
      },
    });
    data.forEach(({ bars, id }, i) => {
      if (bars.length < 2) return;
      const line = chart.addSeries(LineSeries, {
        title: id.toUpperCase(),
        color: token(tones[i]),
        lineStyle: i as LineStyle,
        lineWidth: 2,
        priceLineVisible: false,
      });
      line.setData(
        bars.map((b) => ({
          time: b.day,
          value: (b.close / bars[0].close) * 100,
        })),
      );
    });
    chart.timeScale().fitContent();
    return () => chart.remove();
  }, [data, light]);
  return (
    <div
      ref={host}
      aria-label="Relative index performance chart"
      style={{ height: 320 }}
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
  const [series, setSeries] = useState<Series[] | null>(null);
  useEffect(() => {
    const url = new URL(location.href);
    url.searchParams.set("compare", ids.join(","));
    url.searchParams.set("range", range);
    history.replaceState(null, "", url);
    const abort = new AbortController();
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
  return (
    <Page subtitle="Relative index performance and daily-return correlations.">
      <div className="controls">
        <label>
          Add index
          <select
            value=""
            disabled={ids.length >= 5}
            onChange={(e) => setIds([...ids, e.target.value])}
          >
            <option value="">
              {ids.length >= 5 ? "Five selected" : "Choose an index"}
            </option>
            {markets
              .filter((m) => !ids.includes(m.id))
              .map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} · {m.indexName}
                </option>
              ))}
          </select>
        </label>
        <label>
          Range
          <select
            aria-label="Range"
            value={range}
            onChange={(e) => setRange(e.target.value)}
          >
            {ranges.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="controls">
        {ids.map((id) => (
          <button
            key={id}
            aria-label={"Remove " + label(id)}
            onClick={() => setIds(ids.filter((x) => x !== id))}
          >
            {label(id)} ×
          </button>
        ))}
      </div>
      {!ids.length ? (
        <p>Select up to five indices to compare.</p>
      ) : !series ? (
        <p role="status">Loading cached daily observations…</p>
      ) : (
        <>
          {series.some((s) => s.bars.length >= 2) ? (
            <Chart data={series} />
          ) : (
            <p className="empty-panel">
              No history to chart. At least two dated levels per index are
              required for this range.
            </p>
          )}
          <table className="market-table">
            <thead>
              <tr>
                <th>Index</th>
                <th>First observation</th>
                <th>Latest observation</th>
                <th>Observed return</th>
              </tr>
            </thead>
            <tbody>
              {series.map((s) => (
                <tr key={s.id}>
                  <td>{label(s.id)}</td>
                  <td>{s.bars[0]?.day ?? "—"}</td>
                  <td>{s.bars.at(-1)?.day ?? "—"}</td>
                  <td>
                    {s.error ??
                      (s.bars.length < 2
                        ? "Insufficient history"
                        : signed(
                            (s.bars.at(-1)!.close / s.bars[0].close - 1) * 100,
                          ) + "%")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="note">
            Each line starts at 100 on its first available observation. Dates
            above show actual coverage. TradingView Lightweight Charts™ ·
            Copyright © 2026{" "}
            <a href="https://www.tradingview.com/">TradingView, Inc.</a>
          </p>
          <h2>Correlation of daily returns</h2>
          <div className="wide-table">
            <table className="market-table">
              <thead>
                <tr>
                  <th>Index</th>
                  {ids.map((id) => (
                    <th key={id}>{label(id)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {series.map((s, i) => (
                  <tr key={s.id}>
                    <th>{label(s.id)}</th>
                    {returns.map((r, j) => (
                      <td className="num" key={j}>
                        {correlation(returns[i], r)?.toFixed(2) ?? "—"}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="note">
            A coefficient needs two or more matching date intervals with
            variation in both series.
          </p>
        </>
      )}
    </Page>
  );
}
