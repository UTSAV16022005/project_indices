import { Page, useResource } from "./Page";
import { useStore } from "./state";
import { marketUrl } from "./urls";
type Health = {
  lastSuccess: string | null;
  consecutiveFailures: number;
  lastError: { at: string; message: string } | null;
};
export function DataStatus() {
  const markets = useStore((s) => s.markets),
    health = useResource<{ providers: Record<string, Health>; demo: boolean }>(
      "/api/status",
      30000,
    );
  const disconnected = markets.filter(m => !m.quote && !m.feedAvailable);
  const venueOnly = disconnected.filter(m => m.indexName.startsWith("Equity listings")).length;
  const coverage = [
    { label: "Quoted, excluding stale", count: markets.filter(m => m.quote && m.quality !== "Stale").length },
    { label: "Stale", count: markets.filter(m => m.quote && m.quality === "Stale").length },
    { label: "Awaiting quote", count: markets.filter(m => !m.quote && m.feedAvailable).length },
    { label: "No feed connected", count: disconnected.length },
  ];
  return (
    <Page
      subtitle="Provider checks and the quality of each reported index level."
      needsMarkets={false}
    >
      {!!markets.length && <section className="feed-breakdown" aria-label="Quote coverage">
        <div>{coverage.map(({label,count}) => <i key={label} style={{width:(count/markets.length*100)+"%"}}/>)}</div>
        <ul>{coverage.map(({label,count}) => <li key={label}><i/>{label}<b>{count}</b></li>)}</ul>
        {venueOnly > 0 && <p className="note">
          {venueOnly} listings have no assigned benchmark. {disconnected.length - venueOnly} named indices still need a price feed.
        </p>}
      </section>}
      <h2>Providers</h2>
      {health.error ? (
        <p role="alert">
          Provider status could not be loaded. Retrying in 30 seconds.
        </p>
      ) : !health.data ? (
        <p role="status">Loading provider health…</p>
      ) : (
        <>
          {health.data.demo && (
            <p className="note">
              Demo mode uses development fixtures. External providers are idle.
            </p>
          )}
          <div className="wide-table mobile-rows feed-providers">
            <table className="market-table">
              <thead>
                <tr>
                  <th>Provider</th>
                  <th>Last success (UTC)</th>
                  <th>Consecutive failures</th>
                  <th>Last error</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(health.data.providers).map(([name, h]) => (
                  <tr key={name}>
                    <td>{name}</td>
                    <td data-label="Last success (UTC)">
                      {h.lastSuccess
                        ? new Date(h.lastSuccess)
                            .toISOString()
                            .slice(0, 19)
                            .replace("T", " ")
                        : "No successful check recorded"}
                    </td>
                    <td className="num" data-label="Failures">{h.consecutiveFailures}</td>
                    <td data-label={h.lastError ? "Last error" : undefined}>{h.lastError?.message ?? <span className="no-error">—</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      <h2>Market data quality</h2>
      {!markets.length && <p>Waiting for a market snapshot from the server.</p>}
      <div className="wide-table mobile-rows feed-quality">
        <table className="market-table">
          <thead>
            <tr>
              <th>Market</th>
              <th>Index</th>
              <th>Quality</th>
              <th>Source</th>
              <th>Session date</th>
            </tr>
          </thead>
          <tbody>
            {markets.map((m) => (
              <tr key={m.id}>
                <td>{m.name}</td>
                <td>
                  <a href={marketUrl(m.id)}>{m.indexName}</a>
                </td>
                <td>
                  <span className="status-badge">
                    {m.quality ??
                      (m.feedAvailable
                        ? "Awaiting quote"
                        : m.indexName.startsWith("Equity listings") ? "No benchmark" : "No feed connected")}
                  </span>
                </td>
                <td>{m.quote?.source ?? "—"}</td>
                <td>{m.quote?.sessionDate ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Page>
  );
}
