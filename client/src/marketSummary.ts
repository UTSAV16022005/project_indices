import type { Market } from "../../shared/types";

export function marketSummary(markets: Market[], now: number) {
  const live = markets.filter((m) => m.status === "LIVE");
  const lastClose = !live.length && markets.some((m) => m.status !== "UNKNOWN");
  const quotes = lastClose
    ? markets.filter((m) => m.quote && m.quality !== "Stale")
    : live.filter((m) => {
        if (!m.quote || m.quality === "Stale") return false;
        return (
          m.quote.sessionDate ===
          new Intl.DateTimeFormat("en-CA", {
            timeZone: m.timezone,
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
          }).format(now)
        );
      });
  const next = markets
    .filter(
      (m) =>
        m.status !== "UNKNOWN" && m.status !== "LIVE" && m.nextOpen && Date.parse(m.nextOpen) > now,
    )
    .sort((a, b) => Date.parse(a.nextOpen!) - Date.parse(b.nextOpen!))[0];
  return {
    live: live.length,
    lastClose,
    next,
    downShare: quotes.length ? 100 * quotes.filter(m => m.quote!.percent < 0).length / quotes.length : 0,
    breadth: quotes.length
      ? Math.round((100 * quotes.filter((m) => m.quote!.percent > 0).length) / quotes.length)
      : null,
  };
}
