import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { useResource, type Returns } from "./Page";
import { change, periods, type Horizon } from "./screenerData";
import { useStore } from "./state";

export type Metric = { period: Horizon; limit: number; returns: Map<string, number> };
type Control = {
  metric: Metric;
  select: (period: Horizon) => void;
  available: (period: Horizon) => boolean;
  message?: string;
};

export const limits = { Day: 2, "1W": 5, "1M": 10, YTD: 20 };
const PeriodContext = createContext<Control | null>(null);
export const useMarketPeriod = () => useContext(PeriodContext)!;

export function MarketPeriod({ children }: {children: ReactNode}) {
  const [period, setPeriod] = useState(() =>
    periods.find(p => p === new URLSearchParams(location.search).get("period")) ?? "Day");
  const markets = useStore(s => s.markets);
  const history = useResource<Returns>("/api/returns", 60000);
  const { data } = history;
  const control = useMemo(() => {
    const returns = new Map<string,number>();
    for (const m of markets) {
      const value = change(m,period,data);
      if (value != null) returns.set(m.id,value);
    }
    const available = (p: Horizon) => p === "Day" || markets.some(m => change(m,p,data) != null);
    return {
      metric: { period, limit: limits[period], returns },
      available,
      message: period === "Day" ? undefined : history.error ? "History unavailable. Retrying in a minute." :
        !data ? "Loading history…" : !returns.size ? "No history for this period. Try Day." : undefined,
      select(p: Horizon) {
        const url = new URL(location.href);
        if (p === "Day") url.searchParams.delete("period");
        else url.searchParams.set("period", p);
        window.history.replaceState(null,"",url);
        setPeriod(p);
      },
    };
  }, [markets, period, data, history.error]);
  return <PeriodContext.Provider value={control}>{children}</PeriodContext.Provider>;
}
