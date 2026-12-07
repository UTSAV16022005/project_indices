import { create } from "zustand";
import {
  destinations,
  formats,
  timezones,
  type Preferences,
} from "../../shared/preferences";
import { useAccount, accountRequest } from "./account";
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
let applying = false,
  queue = Promise.resolve();
function apply(patch: Partial<Preferences>) {
  applying = true;
  try {
    for (const [key, value] of Object.entries(patch))
      localStorage.setItem("wmg." + key, String(value));
    if (patch.numberFormat) setPriceLocale(patch.numberFormat);
    if (patch.light !== undefined) useStore.setState({ light: patch.light });
    if (patch.accessible !== undefined)
      useStore.setState({ accessible: patch.accessible });
    const { light, accessible, ...other } = patch;
    usePreferences.setState(other);
  } finally {
    applying = false;
  }
}
function sync(patch: Partial<Preferences>) {
  const email = useAccount.getState().session?.user?.email;
  if (!email) {
    usePreferences.setState({ message: "Saved on this device." });
    return;
  }
  usePreferences.setState({ message: "Saving to account…" });
  queue = queue
    .then(async () => {
      if (useAccount.getState().session?.user?.email !== email) return;
      await accountRequest("preferences", "PUT", patch);
      usePreferences.setState({
        message: "Saved on this device and to your account.",
      });
    })
    .catch(() =>
      usePreferences.setState({
        message:
          "Saved on this device. Account sync failed. Check the connection and try again.",
      }),
    );
}
export function changePreferences(patch: Partial<Preferences>) {
  apply(patch);
  sync(patch);
}
export function bindPreferences() {
  let email: string | undefined;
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
  const users = useAccount.subscribe(({ session }) => {
    if (session?.user?.email !== email) {
      email = session?.user?.email;
      if (session?.user?.preferences) apply(session.user.preferences);
    }
    landing();
  });
  const store = useStore.subscribe((s, prev) => {
    if (applying) return;
    if (s.light !== prev.light) sync({ light: s.light });
    if (s.accessible !== prev.accessible) sync({ accessible: s.accessible });
  });
  landing();
  return () => {
    users();
    store();
  };
}
export function explicitHome() {
  return usePreferences.getState().landing === "/" ? "/" : "/?view=globe";
}
