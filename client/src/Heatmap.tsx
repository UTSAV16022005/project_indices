import { useState, type CSSProperties } from "react";
import { regions } from "../../shared/types";
import { useStore } from "./state";
import { shortName, signed } from "./format";
import { Flag } from "./Directory";
import { Page, useResource, type Period, type Returns } from "./Page";
import { marketUrl } from "./account";

export function Heatmap() {
  const markets = useStore((s) => s.markets);
  const [region, setRegion] = useState(""),
    [group, setGroup] = useState("Region"),
    [flags, setFlags] = useState(false);
  const [metric, setMetric] = useState<"Day" | Period>("Day");
  const history = useResource<Returns>("/api/returns", 60000);
  const filtered = markets.filter((m) => !region || region === m.region);
  const periods = ["1W", "1M", "YTD"] as const;
  const available = (p: Period) =>
    filtered.some((m) => history.data?.[m.id]?.[p] != null);
  const groups = new Map<string, typeof filtered>();
  for (const m of filtered) {
    const key = group === "Region" ? m.region : m.status;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(m);
  }
  return (
    <Page subtitle="Index performance across tracked markets.">
      <div className="controls">
        <label>
          Region
          <select value={region} onChange={(e) => setRegion(e.target.value)}>
            <option value="">All regions</option>
            {regions.map((r) => (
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
      </div>
      <div className="heat-key">
        <span>−3%</span>
        <i />
        <span>+3%</span>
        <span>Hatching · outside live session</span>
      </div>
      <p className="note">
        Tiles have equal area because market-cap data is unavailable.{" "}
        {history.error
          ? "Historical returns could not be loaded."
          : periods.some((p) => !available(p))
            ? "Unavailable periods need more dated price observations."
            : ""}
      </p>
      {[...groups].map(([key, items]) => (
        <section key={key}>
          <h2>
            {key} <small>{items.length}</small>
          </h2>
          <div className="tile-grid">
            {items.map((m) => {
              const n =
                metric === "Day"
                  ? m.quote?.percent
                  : history.data?.[m.id]?.[metric];
              const change = n == null ? "—" : signed(n) + "%";
              return (
                <a
                  key={m.id}
                  href={marketUrl(m.id)}
                  className={
                    "heat-tile " + (m.status === "LIVE" ? "" : "hatched")
                  }
                  style={
                    {
                      "--tone":
                        n == null || n === 0
                          ? "var(--flat)"
                          : n > 0
                            ? "var(--gain)"
                            : "var(--loss)",
                      "--weight":
                        (n == null
                          ? 0
                          : Math.min(1, Math.abs(n) / 3) * 45 + 8) + "%",
                    } as CSSProperties
                  }
                  title={[
                    m.name,
                    m.indexName,
                    metric + " " + (n == null ? "unavailable" : change),
                    m.status,
                  ].join(" · ")}
                >
                  {flags && <Flag m={m} />}
                  <strong>{shortName(m)}</strong>
                  <span>{change}</span>
                </a>
              );
            })}
          </div>
        </section>
      ))}
    </Page>
  );
}
