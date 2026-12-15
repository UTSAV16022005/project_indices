import { useEffect, useState, type ReactNode } from "react";
import { useStore } from "./state";
import { pageTitle } from "./Navigation";

export function Page({
  children,
  controls,
  headingActions,
  subtitle,
  needsMarkets = true,
}: {
  children: ReactNode;
  controls?: ReactNode;
  headingActions?: ReactNode;
  subtitle: string;
  needsMarkets?: boolean;
}) {
  const markets = useStore((s) => s.markets.length),
    hasSnapshot = useStore((s) => s.hasSnapshot),
    failed = useStore((s) => s.loadFailed);
  return (
    <main className="data-page" data-page={pageTitle}>
      <header className="page-heading">
        <h1>{pageTitle}</h1>
        <p>{subtitle}</p>
        {headingActions}
      </header>
      {controls}
      {needsMarkets && !markets ? (
        <div role="status" className="page-state">
          {failed
            ? "Market data could not be loaded. Reconnecting to the feed…"
            : hasSnapshot
              ? "The server returned no tracked markets."
              : "Loading tracked markets…"}
          {!failed && !hasSnapshot && <div className="skeleton" aria-hidden="true"><i/><i/><i/></div>}
          {(failed || hasSnapshot) && <a href="/status">View data status</a>}
        </div>
      ) : (
        children
      )}
    </main>
  );
}
export function useResource<T>(url: string, refresh = 0) {
  const [result, set] = useState<{ url: string; data?: T; error?: string }>({
    url,
  });
  useEffect(() => {
    const controller = new AbortController();
    async function read() {
      try {
        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) throw Error("Server returned " + response.status);
        const data = await response.json();
        if (!controller.signal.aborted) set({ url, data });
      } catch (e) {
        if (!controller.signal.aborted)
          set({ url, error: (e as Error).message });
      }
    }
    void read();
    const timer = refresh ? setInterval(read, refresh) : undefined;
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [url, refresh]);
  return result.url === url ? result : { url };
}
export type Period = "1W" | "1M" | "YTD";
export type Returns = Record<string, Partial<Record<Period, number>>>;
export function download(filename: string, type: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
