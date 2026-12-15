import { useMemo } from "react";
import { useStore } from "./state";
import { Page } from "./Page";
import { countdown } from "./format";
import { marketUrl } from "./urls";
import type { Market } from "../../shared/types";

import { Flag } from "./Directory";
import { SessionBadge } from "./MarketMarks";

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
  const clocks = useMemo(() => {
    const result = new Map<string, { time: string; offset: string }>();
    for (const { timezone } of exchanges) {
      if (result.has(timezone)) continue;
      const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: timezone, hour: "2-digit", minute: "2-digit", timeZoneName: "shortOffset",
      }).formatToParts(now);
      const part = (type: Intl.DateTimeFormatPartTypes) => parts.find(p => p.type === type)?.value ?? "";
      result.set(timezone, { time: part("hour") + ":" + part("minute"), offset: part("timeZoneName").replace("GMT", "UTC") });
    }
    return result;
  }, [exchanges, now]);
  return (
    <Page subtitle="Exchange-local clocks and trading sessions, sorted by next opening.">
      <div className="world-clocks" aria-label="Local market times">
        {["usa","gbr","ind","hkg","jpn","aus"].map((id, i) => {
          const m = markets.find(m => m.id === id);
          if (!m) return null;
          const clock = clocks.get(m.timezone);
          return <a key={id} href={marketUrl(id)} title={m.exchange + " · " + countdown(m, now)}>
            <span><Flag m={m}/>{["New York","London","Mumbai","Hong Kong","Tokyo","Sydney"][i]}</span>
            <time>{clock?.time}</time>
            <SessionBadge status={m.status}/>
          </a>;
        })}
      </div>
      <div className="wide-table hours-table" tabIndex={0} aria-label="Exchange hours">
        <table className="market-table">
          <thead>
            <tr>
              <th>Exchange</th>
              <th>Market</th>
              <th className="num">Local time</th>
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
                <td><Flag m={m}/> {m.name}</td>
                <td className="num">{clocks.get(m.timezone)?.time}</td>
                <td title={m.timezone}>
                  <span className="zone-full">{m.timezone}</span>
                  <span className="zone-offset">{clocks.get(m.timezone)?.offset}</span>
                </td>
                <td>
                  <SessionBadge status={m.status} />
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
