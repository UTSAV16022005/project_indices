export const destinations = [
  "/",
  "/heatmap",
  "/screener",
  "/compare",
  "/calendar",
  "/watchlist",
  "/hours",
  "/status",
  "/settings",
] as const;
export const timezones = ["exchange", "UTC", "local"] as const;
export const formats = ["en-US", "en-IN", "de-DE"] as const;
export interface Preferences {
  light: boolean;
  accessible: boolean;
  timezone: (typeof timezones)[number];
  numberFormat: (typeof formats)[number];
  landing: (typeof destinations)[number];
}
