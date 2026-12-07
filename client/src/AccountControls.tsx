import { useEffect, useState } from "react";
import { Bookmark, BookmarkCheck, UserRound } from "lucide-react";
import { accountRequest, loadSession, setUser, useAccount, type Account } from "./account";

export function AccountSessionState() {
  const error = useAccount(s => s.sessionError);
  return error ? <p role="alert">{error} <button onClick={() => void loadSession().catch(() => {})}>Retry</button></p> : <p role="status">Loading account…</p>;
}

export function AccountLink() {
  const session = useAccount(s => s.session);
  useEffect(() => { void loadSession().catch(() => {}); }, []);
  const label = session?.user ? "My account" : "Sign in";
  return <a className="account-link" href="/login/" aria-label={label} title={label}><UserRound size={16}/><span>{label}</span></a>;
}

export function SaveMarket({ id }: { id: string }) {
  const session = useAccount(s => s.session);
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  if (!session?.enabled) return null;
  if (!session.user) return <a className="save-market" href={"/login/?market=" + encodeURIComponent(id)}><Bookmark size={14}/>Sign in to save</a>;
  const saved = session.user.saved.includes(id);
  async function toggle() {
    setBusy(true); setError("");
    try { const { user } = await accountRequest<{user: Account}>("saved/" + encodeURIComponent(id), "PUT", { saved: !saved }); setUser(user); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  return <><button className="save-market" aria-pressed={saved} disabled={busy} onClick={toggle}>
    {saved ? <BookmarkCheck size={14}/> : <Bookmark size={14}/>} {saved ? "Saved to watchlist" : "Save to watchlist"}
  </button>{error && <p role="alert">{error}</p>}</>;
}
