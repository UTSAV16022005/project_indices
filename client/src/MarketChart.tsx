import { useEffect, useState } from "react";
import type { Market, Point, Quote } from "../../shared/types";
import { direction, number, signed, shortDate } from "./format";

const ranges = ["1D", "1M", "6M", "YTD", "1Y"] as const;
type Range = typeof ranges[number];
type Series = { url: string; points: Point[]; error?: boolean };

export function MarketChart({ market, quote, timeZone }: {
  market: Market;
  quote: Quote;
  timeZone: string;
}) {
  const daily = quote.frequency === "eod";
  const [range, choose] = useState<Range>(daily ? "1M" : "1D");
  const [series, setSeries] = useState<Series>();
  const [retry, refresh] = useState(0);
  const [cursor, inspect] = useState<number | null>(null);
  const session = range === "1D";
  const url = "/api/markets/" + market.id + (session ? "/intraday" : "/history?range=" + range);
  useEffect(() => {
    const controller = new AbortController();
    async function read() {
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) throw Error();
      const data = await response.json();
      const points: Point[] = session
        ? data.sessionDate === quote.sessionDate ? data.points : []
        : data.bars.map((b: { day: string; close: number }) => ({ t: Date.parse(b.day), v: b.close }));
      if (!controller.signal.aborted) setSeries({ url, points });
    }
    read().catch(() => {
      if (!controller.signal.aborted) setSeries({ url, error: true, points: [] });
    });
    return () => controller.abort();
  }, [url, session, quote.asOf, quote.sessionDate, retry]);

  const points = series?.url === url ? series.points : [];
  const latest = points.length - 1;
  const index = Math.min(cursor ?? latest, latest);
  const point = points[index];
  const values = points.map(p => p.v);
  const lo = Math.min(...values), hi = Math.max(...values);
  const x = (i: number) => 4 + 592 * i / Math.max(1, latest);
  const y = (v: number) => hi === lo ? 75 : 139 - (v - lo) / (hi - lo) * 128;
  const line = points.map((p, i) => x(i) + "," + y(p.v)).join(" ");
  const change = point ? (point.v / (session ? quote.previousClose : points[0].v) - 1) * 100 : 0;
  const clock = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone });
  const label = (p: Point) => session ? clock.format(p.t)
    : new Date(p.t).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "2-digit", timeZone: "UTC" });
  const date = session ? shortDate(quote.sessionDate) : "Daily levels";
  return <section className="market-chart" aria-label="Index history">
    <div className="chart-toolbar">
      <div className="segments">
        {ranges.map(r => <button key={r} disabled={r === "1D" && daily}
          title={r === "1D" && daily ? "This source reports daily closes only" : undefined}
          aria-pressed={r === range} onClick={() => { choose(r); inspect(null); }}>{r}</button>)}
      </div>
      <span>{date}</span>
    </div>
    {series?.url !== url ? <p role="status">Loading price history…</p>
      : series.error ? <p role="alert">History unavailable. <button onClick={() => {
        setSeries(undefined);
        refresh(v => v + 1);
      }}>Retry</button></p>
      : points.length < 2 ? <p>Fewer than two observations for this period. Try another range.</p>
      : <>
        <div className="chart-readout">
          <span>{cursor === null ? session ? "Session" : "Observed return" : label(point)}</span>
          <b className="num">{number(point.v)}</b>
          <b className={"num " + direction(change)}>{signed(change)}%</b>
        </div>
        <div className="price-plot">
        <div className="plot" role="slider" tabIndex={0} aria-label="Inspect historical price"
          aria-valuemin={0} aria-valuemax={latest} aria-valuenow={index}
          aria-valuetext={label(point) + ", " + number(point.v)}
          onKeyDown={e => {
            const targets: Record<string, number> = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: latest };
            if (!Object.hasOwn(targets, e.key)) return;
            e.preventDefault();
            inspect(Math.max(0, Math.min(latest, targets[e.key])));
          }}
          onPointerMove={e => {
            const rect = e.currentTarget.getBoundingClientRect();
            inspect(Math.max(0, Math.min(latest, Math.round((e.clientX - rect.left) / rect.width * latest))));
          }}
          onPointerLeave={() => inspect(null)} onBlur={() => inspect(null)}>
          <svg viewBox="0 0 600 150" preserveAspectRatio="none" aria-hidden="true"
            className={direction(session ? quote.percent : values[latest] - values[0])}>
            {[11, 43, 75, 107, 139].map(row => <path className="chart-grid" d={"M0 " + row + "H600"} key={row}/>)}
            <polygon points={"4,150 " + line + " 596,150"} fill="currentColor" opacity=".075"/>
            <polyline points={line} stroke="currentColor" strokeWidth="1.8" vectorEffect="non-scaling-stroke" fill="none"/>
            {cursor !== null && <path d={"M" + x(index) + " 0v150 M0 " + y(point.v) + "h600"} stroke="var(--secondary)" strokeDasharray="4 4"/>}
          </svg>
        </div>
        <div className="price-axis" aria-hidden>
          {(hi === lo ? [hi] : [hi,(lo+hi)/2,lo]).map((value,i) =>
            <span key={i} style={{top:(y(value)/150)*100 + "%"}}>{number(value)}</span>)}
        </div>
        </div>
        <div className="plot-dates"><span>{label(points[0])}</span><span>{label(points[Math.floor(latest / 2)])}</span><span>{label(points[latest])}</span></div>
      </>}
  </section>;
}
