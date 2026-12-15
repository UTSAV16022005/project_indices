import { create } from "zustand";
import {
  destinations,
  formats,
  timezones,
  type Preferences,
} from "../../shared/preferences";
import { useStore } from "./state";
import { setPriceLocale } from "./format";

function stored<T extends string>(
  key: string,
  allowed: readonly T[],
  fallback: T,
) {
  const value = localStorage.getItem("wmg." + key) as T;
  return allowed.includes(value) ? value : fallback;
}
export const usePreferences = create<{
  timezone: Preferences["timezone"];
  numberFormat: Preferences["numberFormat"];
  landing: Preferences["landing"];
  message: string;
}>(() => ({
  timezone: stored("timezone", timezones, "exchange"),
  numberFormat: stored("numberFormat", formats, "en-US"),
  landing: stored("landing", destinations, "/"),
  message: "",
}));
export function changePreferences(patch: Partial<Preferences>) {
  for (const [key, value] of Object.entries(patch))
    localStorage.setItem("wmg." + key, String(value));
  if (patch.numberFormat) setPriceLocale(patch.numberFormat);
  if (patch.light !== undefined) useStore.setState({ light: patch.light });
  if (patch.accessible !== undefined)
    useStore.setState({ accessible: patch.accessible });
  const { light, accessible, ...other } = patch;
  usePreferences.setState({ ...other, message: "Saved on this device." });
}
export function bindPreferences() {
  function landing() {
    const dest = usePreferences.getState().landing;
    if (
      location.pathname === "/" &&
      !location.search &&
      !location.hash &&
      dest !== "/"
    )
      location.replace(dest);
  }
  landing();
}
export function explicitHome() {
  return usePreferences.getState().landing === "/" ? "/" : "/?view=globe";
}
