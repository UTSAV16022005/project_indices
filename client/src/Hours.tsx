import { useMemo } from "react";
import { useStore } from "./state";
import { Page } from "./Page";
import { countdown } from "./format";
import { marketUrl } from "./account";
import type { Market } from "../../shared/types";

export function Hours({ now }: { now: number }) {
  const markets = useStore((s) => s.markets);
  const exchanges = useMemo(() => {
    const unique = new Map<string, Market>();
    for (const m of markets) {
      const key = m.exchange + "|" + m.timezone;
      if (!unique.has(key) || unique.get(key)!.status === "UNKNOWN")
        unique.set(key, m);
    }
    return [...unique.values()].sort(
      (a, b) =>
        Number(!a.nextOpen) - Number(!b.nextOpen) ||
        (a.nextOpen ?? "").localeCompare(b.nextOpen ?? "") ||
        a.exchange.localeCompare(b.exchange),
    );
  }, [markets]);
  const clocks = new Map<string, string>();
  function local(zone: string) {
    if (!clocks.has(zone))
      clocks.set(
        zone,
        new Date(now).toLocaleTimeString("en-GB", {
          timeZone: zone,
          hour: "2-digit",
          minute: "2-digit",
        }),
      );
    return clocks.get(zone);
  }
  return (
    <Page subtitle="Exchange-local clocks and trading sessions, sorted by next opening.">
      <div className="wide-table">
        <table className="market-table">
          <thead>
            <tr>
              <th>Exchange</th>
              <th>Market</th>
              <th>Local time</th>
              <th>Time zone</th>
              <th>Session</th>
              <th>Next transition</th>
            </tr>
          </thead>
          <tbody>
            {exchanges.map((m) => (
              <tr key={m.exchange + m.timezone}>
                <td>
                  <a href={marketUrl(m.id)}>{m.exchange}</a>
                </td>
                <td>{m.name}</td>
                <td className="num">{local(m.timezone)}</td>
                <td>{m.timezone}</td>
                <td>
                  {m.status === "LUNCH BREAK"
                    ? "Lunch break"
                    : m.status === "UNKNOWN"
                      ? "Schedule unknown"
                      : m.status}
                </td>
                <td>{countdown(m, now)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Page>
  );
}
