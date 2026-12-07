import { create } from "zustand";

import type { Preferences } from "../../shared/preferences";
import type { MarketList } from "../../shared/watchlist";
export type Account = { email: string; saved: string[]; lists?:MarketList[]; preferences?:Partial<Preferences> };
type Session = { enabled: boolean; user: Account | null };

export const useAccount = create<{ session: Session | null; sessionError?: string }>(() => ({ session: null }));
export function setUser(user: Account | null) {
  useAccount.setState({ session: { enabled: true, user } });
}

export async function accountRequest<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch("/api/account/" + path, {
      method, credentials: "same-origin", cache: "no-store",
      headers: { "X-WMG-Request": "account", ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error("Couldn’t reach the server. Check your connection and try again.");
  }
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    if (response.status === 401 && path.startsWith("saved/")) setUser(null);
    throw new Error(data?.error || (response.status === 429 ? "Too many requests. Try again shortly." : "Accounts are temporarily unavailable. Try again shortly."));
  }
  return data as T;
}

export async function loadSession() {
  useAccount.setState({ sessionError: undefined });
  try {
    const session = await accountRequest<Session>("session");
    useAccount.setState({ session });
  } catch (error) {
    useAccount.setState({ sessionError: (error as Error).message });
    throw error;
  }
}
export function marketUrl(id: string | null) {
  return id && /^[a-z0-9_-]{1,80}$/i.test(id) ? "/?market=" + encodeURIComponent(id) : "/";
}
