import { createContext, useContext, type ReactNode } from "react";
import { direction } from "./format";
import { useResource } from "./Page";

type Closes = Record<string, { day: string; close: number }[]>;
const WeeklyContext = createContext<Closes>({});

export function WeeklyFeed({children}: {children: ReactNode}) {
  const result = useResource<Closes>("/api/weekly-closes", 60000);
  return <WeeklyContext.Provider value={result.data ?? {}}>{children}</WeeklyContext.Provider>;
}

function sparkPoints(bars: { day: string; close: number }[]) {
  const levels = bars.map(b => b.close);
  const min = Math.min(...levels), range = Math.max(...levels) - min;
  const start = Date.parse(bars[0].day), duration = Date.parse(bars.at(-1)!.day) - start;
  return bars.map(b => (1 + 46 * (Date.parse(b.day) - start) / duration) + "," +
    (range ? 16 - 14 * (b.close - min) / range : 9)).join(" ");
}

export function WeeklyTrend({id, fallback}: {id: string; fallback?: ReactNode}) {
  const bars = useContext(WeeklyContext)[id];
  if (!bars || bars.length < 2) return fallback ?? null;
  const points = sparkPoints(bars);
  return <svg viewBox="0 0 48 18" role="img" aria-label={"Daily closing prices, " + bars[0].day + " to " + bars.at(-1)!.day}
    className={"week-spark " + direction(bars.at(-1)!.close - bars[0].close)}>
    <title>One week of reported levels</title>
    <polygon fill="currentColor" fillOpacity=".09" points={"1,18 " + points + " 47,18"}/>
    <polyline fill="none" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.35" points={points} />
  </svg>;
}

export function SessionTrend({levels, change}: {levels:number[]; change:number}) {
  if (levels.length < 2) return null;
  const min = Math.min(...levels), range = Math.max(...levels) - min;
  const points = levels.map((v,i) => (1 + 74 * i / (levels.length-1)).toFixed(1) + "," +
    (range ? 25 - 22 * (v - min) / range : 14).toFixed(1)).join(" ");
  return <svg className={"week-spark " + direction(change)} role="img" aria-label="Latest session trend"
    viewBox="0 0 76 28" preserveAspectRatio="none">
    <polygon fill="currentColor" fillOpacity=".09" points={"1,28 " + points + " 75,28"} />
    <polyline fill="none" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.4" points={points}/>
  </svg>;
}
