import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Download, Search, SlidersHorizontal } from "lucide-react";
import type { Market } from "../../shared/types";
import { Page, useResource, download, type Returns } from "./Page";
import { marketMatches } from "./countries";
import { number } from "./format";
import { marketUrl } from "./urls";
import { useStore } from "./state";
import { SessionBadge, ChangePill } from "./MarketMarks";
import { Flag } from "./Directory";
import { displayRegion, regionTokens, sessionLabels } from "./marketVisual";
import { diagramData, periods } from "./screenerData";
import { ScreenerPanel } from "./ScreenerPanel";

const views = [
  ["sankey", "Sankey"],
  ["alluvial", "Alluvial"],
  ["convergence", "Convergence"],
  ["flow", "Flow"],
  ["table", "Table"],
] as const;

const columns = [
  "Country",
  "Index",
  "Last",
  "Chg%",
  "1W",
  "1M",
  "YTD",
  "Status",
  "Local time",
  "Next open",
] as const;
type Column = (typeof columns)[number];
function columnClass(column: Column) {
  return column === "Country" || column === "Index" || column === "Status" ? undefined : "num";
}

const compactScreen = matchMedia("(max-width: 767px)");
function onScreenResize(callback: () => void) {
  compactScreen.addEventListener("change", callback);
  return () => compactScreen.removeEventListener("change", callback);
}

export function Screener({ now }: { now: number }) {
  const markets = useStore((s) => s.markets),
    history = useResource<Returns>("/api/returns", 60000);
  const [params, setParams] = useState(
    () => new URLSearchParams(location.search),
  );
  const compact = useSyncExternalStore(onScreenResize, () => compactScreen.matches);
  const [filtersOpen, toggleFilters] = useState(false);
  const get = (k: string) => params.get(k) || "";
  const mode = views.find(([id]) => id === get("view"))?.[0] ??
    (get("columns") || get("sort") ? "table" : "sankey");
  const period = mode === "sankey" || mode === "convergence"
    ? periods.find(p => p === get("period")) || "Day" : "Day";
  const body = useRef<HTMLDivElement>(null),
    [offset, scroll] = useState(0),
    [height, resize] = useState(480);
  useEffect(() => {
    if (!body.current) return;
    const el = body.current;
    const ro = new ResizeObserver(() => resize(el.clientHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, [markets.length, mode]);
  function update(values: Record<string, string>) {
    const next = new URLSearchParams(params);
    next.delete("focus");
    for (const [k, v] of Object.entries(values)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    const url = new URL(location.href);
    url.search = next.toString();
    window.history.replaceState(null, "", url);
    setParams(next);
    if (body.current) body.current.scrollTop = 0;
    scroll(0);
  }
  const requested = columns.filter(
    (c) => !get("columns") || get("columns").split(",").includes(c),
  );
  const visible = requested.length ? requested : columns;
  const mobileOrder: readonly Column[] = ["Country", "Last", "Chg%", "Index", "Status", "1W", "1M", "YTD", "Local time", "Next open"];
  const displayColumns = compact ? mobileOrder.filter(c => visible.includes(c)) : visible;
  const sort = columns.find((c) => c === get("sort")) || "Country",
    desc = get("order") === "desc";
  const clocks = new Map<string, string>();
  function value(m: Market, c: Column): string | number | null {
    switch (c) {
      case "Country":
        return m.name;
      case "Index":
        return m.indexName;
      case "Status":
        return m.status;
      case "Last":
        return m.quote?.level ?? null;
      case "Chg%":
        return m.quote?.percent ?? null;
      case "1W":
      case "1M":
      case "YTD":
        return history.data?.[m.id]?.[c] ?? null;
      case "Next open":
        return m.nextOpen;
      case "Local time":
        if (!clocks.has(m.timezone))
          clocks.set(
            m.timezone,
            new Date(now).toLocaleTimeString("en-GB", {
              timeZone: m.timezone,
              hour: "2-digit",
              minute: "2-digit",
            }),
          );
        return clocks.get(m.timezone)!;
    }
  }
  const rows = markets
    .filter(
      (m) =>
        marketMatches(m, get("q")) &&
        (get("quoted") !== "1" || !!m.quote) &&
        (!get("region") || displayRegion(m) === get("region")) &&
        (!get("status") || m.status === get("status")) &&
        (!get("threshold") ||
          (m.quote && Math.abs(m.quote.percent) >= Number(get("threshold")))),
    )
    .sort((a, b) => {
      const x = value(a, sort),
        y = value(b, sort);
      if (x == null || y == null) return Number(x == null) - Number(y == null);
      return (
        (typeof x === "number" && typeof y === "number"
          ? x - y
          : String(x).localeCompare(String(y))) * (desc ? -1 : 1) ||
        a.id.localeCompare(b.id)
      );
    });
  const start = Math.min(rows.length, Math.max(0, Math.floor(offset / 32) - 4)),
    end = Math.min(rows.length, start + Math.ceil(height / 32) + 9);
  const data = mode === "table" || !rows.length ? null : diagramData(mode, rows, period, history.data);
  const selected = data?.choices.find(g => g.key === get("focus") && g.rows.length);
  const output = selected?.rows || (data?.mode === "convergence" && data.valid.length ? data.valid : rows);
  const filterCount = ["region", "status", "threshold", "quoted"].filter(get).length;
  function csv() {
    const escape = (v: unknown) =>
      '"' + String(v ?? "").replace(/"/g, '""') + '"';
    download(
      "market-screener.csv",
      "text/csv;charset=utf-8",
      [visible, ...output.map((m) => visible.map((c) => value(m, c)))]
        .map((row) => row.map(escape).join(","))
        .join("\r\n"),
    );
  }
  const controls = (
      <div className="controls screen-filters" data-expanded={filtersOpen}>
        <label className="screen-search">
          <span className={compact ? "sr-only" : ""}>Search</span>
          <Search size={16} aria-hidden/>
          <input
            value={get("q")}
            onChange={(e) => update({ q: e.target.value })}
            placeholder={compact ? "Search markets" : "Country, index or symbol"}
          />
        </label>
        <label>
          Region
          <select
            value={get("region")}
            onChange={(e) => update({ region: e.target.value })}
          >
            <option value="">All regions</option>
            {Object.keys(regionTokens).map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
        <label>
          Status
          <select
            value={get("status")}
            onChange={(e) => update({ status: e.target.value })}
          >
            <option value="">All sessions</option>
            {[
              ...new Set(markets.map((m) => m.status)),
              ...(get("status") &&
              !markets.some((m) => m.status === get("status"))
                ? [get("status")]
                : []),
            ]
              .sort()
              .map((v) => (
                <option key={v} value={v}>{sessionLabels[v as Market["status"]] || v}</option>
              ))}
          </select>
        </label>
        <label className="screen-threshold" title="Includes rises and falls of at least this percentage today">
          Min daily move (%)
          <input
            type="number"
            placeholder="Either direction"
            min="0"
            step="0.1"
            value={get("threshold")}
            onChange={(e) => update({ threshold: e.target.value })}
          />
        </label>
        {mode === "table" && <details className="column-picker">
          <summary>Columns</summary>
          <div>
            {columns.map((c) => (
              <label key={c}>
                <input
                  type="checkbox"
                  checked={visible.includes(c)}
                  disabled={visible.length === 1 && visible.includes(c)}
                  onChange={() =>
                    update({
                      columns: columns
                        .filter((v) =>
                          v === c ? !visible.includes(v) : visible.includes(v),
                        )
                        .join(","),
                    })
                  }
                />
                {c}
              </label>
            ))}
          </div>
        </details>}
        <label>
          <input type="checkbox" checked={get("quoted") === "1"}
            onChange={e => update({ quoted: e.target.checked ? "1" : "" })}/>
          Quotes only
        </label>
        {compact && <button className="filter-disclosure" aria-expanded={filtersOpen} onClick={() => toggleFilters(!filtersOpen)}>
          <SlidersHorizontal size={14} aria-hidden/>Filters{filterCount > 0 && " (" + filterCount + ")"}
        </button>}
        <button className="screen-export" aria-label="Export CSV" onClick={csv} title={"Export " + output.length + " matching markets"} disabled={!output.length}>
          <Download size={15} aria-hidden/> {compact ? "CSV" : "Export CSV"}
        </button>
      </div>
  );
  return (
    <Page
      subtitle="Explore market moves by region, return and trading session."
      headingActions={<div className="screen-views" role="group" aria-label="Screener view">
        {views.map(([id, label]) => <button key={id} aria-pressed={id === mode}
          onClick={() => { if (mode !== id) update({view:id}); }}>
          {label}
        </button>)}
      </div>}
      controls={controls}
    >
      {data && <ScreenerPanel data={data} key={[mode,period,get("q"),get("region"),get("status"),get("threshold"),get("quoted")].join("|")}
        period={period} selected={selected} rows={rows} history={history} update={update}/>}
      {mode === "table" && <>
      <p className="note">
        {rows.length} {rows.length === 1 ? "market" : "markets"} ·{" "}
        {history.error
          ? "Historical returns could not be loaded."
          : "A dash means a quote, historical baseline or schedule is unavailable."}{" "}
        {compact ? "Scroll across for more columns." : "Next open in UTC."}
      </p>
      <div
        className="screen-scroll"
        ref={body}
        onScroll={(e) => scroll(e.currentTarget.scrollTop)}
      >
        <table className="market-table" data-first={displayColumns[0]}>
          <thead>
            <tr>
              {displayColumns.map((c) => (
                <th
                  key={c}
                  className={columnClass(c)}
                  data-column={c}
                  aria-sort={
                    sort === c ? (desc ? "descending" : "ascending") : "none"
                  }
                >
                  <button
                    onClick={() =>
                      update({
                        sort: c,
                        order: sort === c && !desc ? "desc" : "asc",
                      })
                    }
                  >
                    {c}
                    {sort === c ? (desc ? " ↓" : " ↑") : ""}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {start > 0 && (
              <tr aria-hidden>
                <td colSpan={visible.length} style={{ height: start * 32 }} />
              </tr>
            )}
            {rows.slice(start, end).map((m) => (
              <tr key={m.id}>
                {displayColumns.map((c) => {
                  const v = value(m, c);
                  return (
                    <td
                      data-column={c}
                      key={c}
                      className={columnClass(c)}
                    >
                      {c === "Index" || c === "Country" ? (
                        <a href={marketUrl(m.id)}>{c === "Country" && <Flag m={m} />} {v}</a>
                      ) : c === "Status" ? <SessionBadge status={m.status}/> : v == null ? (
                        "—"
                      ) : typeof v === "number" ? (
                        c === "Last" ? (
                          <>{m.quality === "Stale" && <span className="stale-note">Stale </span>}{number(v)}</>
                        ) : (
                          <ChangePill value={v} />
                        )
                      ) : c === "Next open" ? (
                        v.slice(0, 16).replace("T", " ")
                      ) : (
                        v
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
            {end < rows.length && (
              <tr aria-hidden>
                <td
                  colSpan={visible.length}
                  style={{ height: (rows.length - end) * 32 }}
                />
              </tr>
            )}
          </tbody>
        </table>
      </div>
      </>}
      {!rows.length && (
        <p className="diagram-state" role="status">
          No markets match these filters. Clear the search or lower the change
          threshold.{" "}<button onClick={() => update({q: "", region: "", status: "", threshold: "", quoted: ""})}>Clear filters</button>
        </p>
      )}
    </Page>
  );
}
