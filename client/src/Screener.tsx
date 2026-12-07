import { useEffect, useRef, useState } from "react";
import { regions, type Market } from "../../shared/types";
import { Page, useResource, download, type Returns } from "./Page";
import { marketMatches } from "./countries";
import { direction, signed, number } from "./format";
import { marketUrl } from "./account";
import { useStore } from "./state";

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
export function Screener({ now }: { now: number }) {
  const markets = useStore((s) => s.markets),
    history = useResource<Returns>("/api/returns", 60000);
  const [params, setParams] = useState(
    () => new URLSearchParams(location.search),
  );
  const body = useRef<HTMLDivElement>(null),
    [offset, scroll] = useState(0),
    [height, resize] = useState(480);
  useEffect(() => {
    if (!body.current) return;
    const el = body.current;
    const ro = new ResizeObserver(() => resize(el.clientHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, [markets.length]);
  const get = (k: string) => params.get(k) || "";
  function update(values: Record<string, string>) {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(values)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    const url = new URL(location.href);
    url.search = next.toString();
    window.history.replaceState(null, "", url);
    setParams(next);
    if (body.current) body.current.scrollTop = 0;
  }
  const visible = columns.filter(
    (c) => !get("columns") || get("columns").split(",").includes(c),
  );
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
        (!get("region") || m.region === get("region")) &&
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
  function csv() {
    const escape = (v: unknown) =>
      '"' + String(v ?? "").replace(/"/g, '""') + '"';
    download(
      "market-screener.csv",
      "text/csv;charset=utf-8",
      [visible, ...rows.map((m) => visible.map((c) => value(m, c)))]
        .map((row) => row.map(escape).join(","))
        .join("\r\n"),
    );
  }
  return (
    <Page subtitle="Filter tracked indices and compare prices, returns and trading sessions.">
      <div className="controls">
        <label>
          Search
          <input
            value={get("q")}
            onChange={(e) => update({ q: e.target.value })}
            placeholder="Country, index or symbol"
          />
        </label>
        <label>
          Region
          <select
            value={get("region")}
            onChange={(e) => update({ region: e.target.value })}
          >
            <option value="">All regions</option>
            {regions.map((r) => (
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
                <option key={v}>{v}</option>
              ))}
          </select>
        </label>
        <label>
          Min |change| %
          <input
            type="number"
            min="0"
            step="0.1"
            value={get("threshold")}
            onChange={(e) => update({ threshold: e.target.value })}
          />
        </label>
        <details className="column-picker">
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
        </details>
        <button onClick={csv}>Export CSV</button>
      </div>
      <p className="note">
        {rows.length} indices ·{" "}
        {history.error
          ? "Historical returns could not be loaded."
          : "A dash means a quote, historical baseline or schedule is unavailable."}{" "}
        Next open in UTC.
      </p>
      <div
        className="screen-scroll"
        ref={body}
        onScroll={(e) => scroll(e.currentTarget.scrollTop)}
      >
        <table className="market-table">
          <thead>
            <tr>
              {visible.map((c) => (
                <th
                  key={c}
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
                {visible.map((c) => {
                  const v = value(m, c);
                  return (
                    <td
                      key={c}
                      className={
                        typeof v === "number"
                          ? "num " + (c === "Last" ? "" : direction(v))
                          : ""
                      }
                    >
                      {c === "Index" || c === "Country" ? (
                        <a href={marketUrl(m.id)}>{v}</a>
                      ) : v == null ? (
                        "—"
                      ) : typeof v === "number" ? (
                        c === "Last" ? (
                          number(v)
                        ) : (
                          signed(v) + "%"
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
      {!rows.length && (
        <p>
          No indices match these filters. Clear the search or lower the change
          threshold.
        </p>
      )}
    </Page>
  );
}
