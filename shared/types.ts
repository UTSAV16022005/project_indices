export type Region =
  "Americas" | "Europe" | "Middle East & Africa" | "Asia-Pacific";
export const regions: Region[] = [
  "Americas",
  "Europe",
  "Middle East & Africa",
  "Asia-Pacific",
];
export type Session = [string, string];
export interface MarketConfig {
  id: string;
  country: string;
  name: string;
  exchange: string;
  indexName: string;
  symbol: string;
  timezone: string;
  weekdays: number[];
  sessions: Session[];
  holidays: string[];
  lat: number;
  lng: number;
  region: Region;
  weeklySessions?: Record<number, Session[]>;
  overrides?: Record<string, Session[]>;
  source?: string;
  restrictToSessions?: boolean;
  calendarRange?: [string, string];
  msciCode?: string;
  msciCurrency?: string;
  twelveMic?: string;
  twelveSymbol?: string;
  finnhubSymbol?: string;
  polygonSymbol?: string;
}
export type Status =
  "LIVE" | "PRE-MARKET" | "POST-MARKET" | "LUNCH BREAK" | "CLOSED" | "HOLIDAY" | "UNKNOWN";
export interface Hours {
  status: Status;
  nextOpen: string | null;
  nextClose: string | null;
  timeline: [number, number][];
}
export interface Quote {
  level: number;
  previousClose: number;
  open: number | null;
  high: number | null;
  low: number | null;
  change: number;
  percent: number;
  asOf: string;
  sessionDate: string;
  frequency?: "eod";
  delayed: boolean;
  source: string;
}
export interface Point {
  t: number;
  v: number;
}
export interface Market extends MarketConfig, Hours {
  quality?: "Live" | "Delayed" | "Closing price" | "Indicative" | "Stale";
  feedAvailable: boolean;
  quote: Quote | null;
  feedIssue: string | null;
  lastChecked: string | null;
}
export interface Snapshot {
  markets: Market[];
  demo: boolean;
  serverTime: string;
}
