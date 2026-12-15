import type { CSSProperties } from "react";
import type { Market } from "../../shared/types";

export const steps = ["loss-strong", "loss-mid", "loss-low", "flat", "gain-low", "gain-mid", "gain-strong"] as const;
export function priceStep(n: number) {
  return steps[n <= -2 ? 0 : n <= -1 ? 1 : n < 0 ? 2 : n === 0 ? 3 : n < 1 ? 4 : n < 2 ? 5 : 6];
}
export const regionTokens = {
  Americas: "americas", Europe: "europe", "Asia-Pacific": "asia", "Middle East & Africa": "mea", Oceania: "oceania",
} as const;
const oceania = new Set(["AUS", "NZL", "PNG", "FJI", "VUT", "WSM", "TON", "SLB", "GUM", "NCL", "PYF"]);
export function displayRegion(m: Market): keyof typeof regionTokens {
  return oceania.has(m.country) ? "Oceania" : m.region;
}
export function regionStyle(m: Market | undefined): CSSProperties {
  return { "--region": m ? "var(--region-" + regionTokens[displayRegion(m)] + ")" : "var(--line)" } as CSSProperties;
}
export const sessionLabels = {
  LIVE: "Open", CLOSED: "Closed", HOLIDAY: "Holiday", "LUNCH BREAK": "Lunch break",
  "PRE-MARKET": "Pre-market", "POST-MARKET": "Post-market", UNKNOWN: "Hours unknown",
};
