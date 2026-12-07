import { Page, useResource } from "./Page";
import { useStore } from "./state";
import { marketUrl } from "./account";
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
  return (
    <Page
      subtitle="Provider checks and the quality of each reported index level."
      needsMarkets={false}
    >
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
          <div className="wide-table">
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
                    <td>
                      {h.lastSuccess
                        ? new Date(h.lastSuccess)
                            .toISOString()
                            .slice(0, 19)
                            .replace("T", " ")
                        : "No successful check recorded"}
                    </td>
                    <td className="num">{h.consecutiveFailures}</td>
                    <td>{h.lastError?.message ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      <h2>Market data quality</h2>
      {!markets.length && <p>Waiting for a market snapshot from the server.</p>}
      <div className="wide-table">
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
                        : "No feed connected")}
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
