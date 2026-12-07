import { useMemo, useSyncExternalStore } from "react";
import { defaultList, type MarketList } from "../../shared/watchlist";
import {
  accountRequest,
  loadSession,
  setUser,
  useAccount,
  type Account,
} from "./account";

const key = "wmg.watchlists";
function subscribe(refresh: () => void) {
  window.addEventListener("storage", refresh);
  window.addEventListener(key, refresh);
  return () => {
    window.removeEventListener("storage", refresh);
    window.removeEventListener(key, refresh);
  };
}
function guestLists(value: string | null): MarketList[] {
  try {
    const lists: MarketList[] = JSON.parse(value ?? "[]");
    if (
      Array.isArray(lists) &&
      lists[0]?.id === "default" &&
      lists.every(
        (l) =>
          typeof l?.id === "string" &&
          typeof l.name === "string" &&
          Array.isArray(l.markets) &&
          l.markets.every((m) => typeof m === "string"),
      )
    )
      return lists;
  } catch {
    /* Use the initial list if the stored value cannot be read. */
  }
  return [defaultList()];
}
export function useLists() {
  const user = useAccount((s) => s.session?.user);
  const value = useSyncExternalStore(subscribe, () =>
    localStorage.getItem(key),
  );
  return useMemo(
    () =>
      user
        ? [defaultList(user.saved), ...(user.lists ?? [])]
        : guestLists(value),
    [user, value],
  );
}
export async function changeList(
  before: MarketList | null,
  after: MarketList | null,
) {
  const id = (before ?? after)!.id;
  if (useAccount.getState().session?.user) {
    try {
      const { user } = await accountRequest<{ user: Account }>(
        "lists/" + encodeURIComponent(id),
        "PUT",
        { before, after },
      );
      setUser(user);
    } catch (error) {
      await loadSession().catch(() => {});
      throw error;
    }
  } else {
    const lists = guestLists(localStorage.getItem(key));
    const current = lists.find((l) => l.id === id) ?? null;
    if (JSON.stringify(current) !== JSON.stringify(before))
      throw Error(
        "The list changed in another tab. Retry with the current list.",
      );
    if (!before && lists.length >= 31)
      throw Error("This browser already has 30 named lists.");
    const next = lists.flatMap((l) =>
      l.id !== id ? [l] : after ? [after] : [],
    );
    if (!before && after) next.push(after);
    localStorage.setItem(key, JSON.stringify(next));
    window.dispatchEvent(new Event(key));
  }
}
