import { useEffect, useState, type ReactNode } from "react";
import { useStore } from "./state";
import { pageTitle } from "./Navigation";

export function Page({
  children,
  subtitle,
  needsMarkets = true,
}: {
  children: ReactNode;
  subtitle: string;
  needsMarkets?: boolean;
}) {
  const markets = useStore((s) => s.markets.length),
    seen = useStore((s) => s.seen),
    failed = useStore((s) => s.loadFailed);
  return (
    <main className="data-page">
      <header className="page-heading">
        <h1>{pageTitle}</h1>
        <p>{subtitle}</p>
      </header>
      {needsMarkets && !markets ? (
        <p role="status">
          {failed
            ? "Market data could not be loaded. Reconnecting to the feed…"
            : seen
              ? "The server returned no tracked markets."
              : "Loading tracked markets…"}
        </p>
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
