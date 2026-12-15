import { create } from "zustand";
import { countryByIso, marketMatches } from "./countries";
import {
  regions,
  type Region,
  type Market,
  type Snapshot,
} from "../../shared/types";
export type Filter = "All" | "Live" | "Closed";
const url = new URL(location.href);
const stored = (key: string, defaultValue: boolean) => {
  try {
    const v = localStorage.getItem("wmg." + key);
    return v === null ? defaultValue : v === "true";
  } catch {
    return defaultValue;
  }
};
type Pref = "labels" | "light" | "accessible" | "night" | "follow" | "rotate" | "ticker";
type State = {
  markets: Market[];
  demo: boolean;
  connected: boolean;
  hasSnapshot: boolean;
  loadFailed: boolean;
  seen: number;
  selected: string | null;
  untrackedCountry: string | null;
  focus: string | null;
  focusSeq: number;
  overviewSeq: number;
  filter: Filter;
  region: Region | null;
  search: string;
  light: boolean;
  accessible: boolean;
  night: boolean;
  follow: boolean;
  rotate: boolean;
  ticker: boolean;
  labels: boolean;
  snapshot: (s: Snapshot) => void;
  select: (id: string | null, fly?: boolean) => void;
  setFilter: (f: Filter) => void;
  selectCountry: (iso: string) => void;
  focusCountry: (iso: string) => void;
  showCountries: (filter: "All" | "Live") => void;
  setRegion: (r: Region | null) => void;
  setSearch: (s: string) => void;
  toggle: (p: Pref) => void;
};
function param(key: string, value: string | null) {
  const u = new URL(location.href);
  if (value) u.searchParams.set(key, value);
  else u.searchParams.delete(key);
  history.replaceState(null, "", u);
}
const initialSelected = url.searchParams.get("market");
const requestedCountry = url.searchParams.get("country")?.toUpperCase() ?? "";
const initialCountry = !initialSelected && countryByIso.has(requestedCountry) ? requestedCountry : null;
export const useStore = create<State>((set, get) => ({
  markets: [],
  demo: false,
  connected: false,
  hasSnapshot: false,
  loadFailed: false,
  seen: 0,
  selected: initialSelected,
  untrackedCountry: initialCountry,
  focus: initialSelected ?? initialCountry,
  focusSeq: 0,
  overviewSeq: 0,
  filter: (["Live", "Closed"].includes(url.searchParams.get("status") || "")
    ? url.searchParams.get("status")
    : "All") as Filter,
  region: regions.find((r) => r === url.searchParams.get("region")) || null,
  search: url.searchParams.get("q") || "",
  light: stored("light", false),
  labels: stored("labels", true),
  ticker: stored("ticker", true),
  accessible: stored("accessible", false),
  night: stored("night", false),
  follow: stored("follow", false),
  rotate: stored(
    "rotate",
    !matchMedia("(prefers-reduced-motion: reduce)").matches,
  ),
  snapshot: (s) => set({
    markets: s.markets, demo: s.demo, seen: Date.now(), hasSnapshot: true, loadFailed: false,
  }),
  select: (id, fly = true) => {
    param("country", null);
    param("market", id);
    set({
      selected: id,
      untrackedCountry: null,
      ...(!id ? { focus: null, focusSeq: get().focusSeq + 1 } : fly ? { focus: id, focusSeq: get().focusSeq + 1 } : {}),
    });
  },
  selectCountry: (iso) => {
    param("market", null);
    param("country", iso);
    set({ selected: null, untrackedCountry: iso, focus: iso, focusSeq: get().focusSeq + 1 });
  },
  focusCountry: (iso) => set({ focus: iso, focusSeq: get().focusSeq + 1 }),
  setFilter: (filter) => {
    param("status", filter === "All" ? null : filter);
    param("market", null);
    param("country", null);
    set({ filter, selected: null, focus: null, untrackedCountry: null, overviewSeq: get().overviewSeq + 1 });
  },
  showCountries: (filter) => {
    const url = new URL(location.href);
    for (const key of ["market", "country", "region", "q", "status"]) url.searchParams.delete(key);
    if (filter === "Live") url.searchParams.set("status", filter);
    history.replaceState(null, "", url);
    set({ filter, selected: null, focus: null, untrackedCountry: null, region: null, search: "", overviewSeq: get().overviewSeq + 1 });
  },
  setRegion: (region) => {
    param("region", region);
    set({ region, focus: null, overviewSeq: get().overviewSeq + 1 });
  },
  setSearch: (search) => {
    param("q", search || null);
    set({ search });
  },
  toggle: (p) => {
    const value = !get()[p];
    try {
      localStorage.setItem("wmg." + p, String(value));
    } catch {}
    set({ [p]: value } as Partial<State>);
  },
}));
export function matches(
  m: Market,
  s: Pick<State, "search" | "region" | "filter">,
) {
  return (
    (!s.region || m.region === s.region) &&
    (s.filter === "All" || (m.status !== "UNKNOWN" && (s.filter === "Live") === (m.status === "LIVE"))) &&
    marketMatches(m, s.search)
  );
}
// Shared hosts can buffer or terminate long-running event streams.
// On those deployments, reuse the same market snapshot without holding a worker open.
function connectByPolling() {
  const controller = new AbortController();
  let timer: number | undefined;
  async function refresh() {
    try {
      const response = await fetch("/api/markets", {
        cache: "no-store",
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15_000)]),
      });
      if (!response.ok) throw Error();
      const snapshot: Snapshot = await response.json();
      if (controller.signal.aborted) return;
      useStore.getState().snapshot(snapshot);
      useStore.setState({ connected: true });
    } catch {
      if (!controller.signal.aborted)
        useStore.setState({ connected: false, loadFailed: !useStore.getState().hasSnapshot });
    }
    if (!controller.signal.aborted) timer = window.setTimeout(refresh, 20_000);
  }
  void refresh();
  return () => {
    controller.abort();
    window.clearTimeout(timer);
  };
}

export function connect() {
  if (document.documentElement.dataset.transport === "poll") return connectByPolling();
  const source = new EventSource("/api/events");
  let active = true;
  fetch("/api/markets")
    .then((r) => {
      if (!r.ok) throw Error();
      return r.json();
    })
    .then((s) => {
      // The stream can open and send heartbeats before it delivers any markets.
      if (active && !useStore.getState().hasSnapshot) useStore.getState().snapshot(s);
    })
    .catch(() => {
      if (active && !useStore.getState().hasSnapshot) useStore.setState({ loadFailed: true });
    });
  source.addEventListener("snapshot", (e) =>
    useStore.getState().snapshot(JSON.parse(e.data)),
  );
  source.addEventListener("changes", (e) => {
    const changes: (Pick<Market, "id"> & Partial<Market>)[] = JSON.parse(
      e.data,
    ).markets;
    const byId = new Map(changes.map((m) => [m.id, m]));
    useStore.setState((s) => ({
      markets: s.markets.map((m) =>
        byId.has(m.id) ? { ...m, ...byId.get(m.id) } : m,
      ),
      seen: Date.now(),
    }));
  });
  source.addEventListener("heartbeat", () =>
    useStore.setState({ seen: Date.now(), connected: true }),
  );
  source.onopen = () =>
    useStore.setState({ connected: true, seen: Date.now() });
  source.onerror = () => useStore.setState({ connected: false });
  return () => {
    active = false;
    source.close();
  };
}
