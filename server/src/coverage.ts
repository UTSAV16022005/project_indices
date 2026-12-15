import type { Region, Session, MarketConfig } from "../../shared/types.js";
import calendars from "./coverage-calendars.json" with { type: "json" };
import { east } from "./coverage.east.js";
import { west } from "./coverage.west.js";
import { closingProvider } from "./closing-feeds.js";
import { publishedProvider } from "./published-closes.js";
import msci from "./country-series.json" with { type: "json" };

export type CoverageRow = [string, string, string, string, string, number, number, Region, string, string?];

type Calendar = Pick<MarketConfig, "weekdays" | "sessions" | "holidays" | "overrides" | "calendarRange">;

export function expandedMarkets(): MarketConfig[] {
  const schedules = calendars as unknown as Record<string, Calendar>;
  return [...east, ...west].flatMap(([country, name, exchange, indexName, timezone, lat, lng, region, source, symbol]) => {
    const primary: MarketConfig = {
      id: country.toLowerCase(), country, name, exchange, indexName, timezone,
      lat, lng, region, source, symbol: symbol ?? "",
      ...(schedules[country] ?? { weekdays: [], sessions: [] as Session[], holidays: [] }),
    };
    const series = msci.find(s => s.country === country);
    if (symbol || !series || (!series.yahoo && !(series.currency && process.env.MSCI_LICENSED === "true"))) return [primary];
    const alternate: MarketConfig = {
      ...primary, id: primary.id + "-msci", indexName: series.name,
      symbol: series.yahoo, msciCode: series.code, msciCurrency: series.currency,
    };
    return publishedProvider(primary) || closingProvider(primary) ? [primary, alternate] : [alternate, primary];
  });
}
