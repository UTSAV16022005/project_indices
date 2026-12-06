import { useEffect, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import { ArrowLeft, ArrowRight, Bookmark, Eye, EyeOff, Globe2, LogOut } from "lucide-react";
import "@fontsource-variable/inter";
import "./login.css";
import type { Snapshot } from "../../shared/types";
import { accountRequest, loadSession, marketUrl, setUser, useAccount, type Account } from "./account";

const globe = marketUrl(new URLSearchParams(location.search).get("market"));

function Watchlist({ user }: { user: Account }) {
  const [markets, setMarkets] = useState<Snapshot["markets"]>([]);
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  useEffect(() => {
    if (!user.saved.length) return;
    const ctrl = new AbortController();
    fetch("/api/markets", { signal: ctrl.signal }).then(r => r.json()).then((data: Snapshot) => setMarkets(data.markets)).catch(() => {});
    return () => ctrl.abort();
  }, [user.saved.length]);
  async function logout() {
    setError(""); setBusy(true);
    try { await accountRequest("logout", "POST"); setUser(null); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  return <section className="form-area">
    <Bookmark className="section-icon" size={25}/>
    <h1>Your watchlist</h1><p className="intro">{user.email}</p>
    {user.saved.length ? <ul className="saved-list">{user.saved.map(id => {
      const m = markets.find(m => m.id === id);
      return <li key={id}><a href={marketUrl(id)}><span><strong>{m?.indexName || id.toUpperCase()}</strong>{m && <small>{m.name} · {m.exchange}</small>}</span><ArrowRight size={17}/></a></li>;
    })}</ul> : <p className="empty-list">Open a market on the globe and choose <strong>Save to watchlist</strong>. Your saved markets will appear here.</p>}
    <a className="primary" href={globe}>Explore the globe <ArrowRight size={17}/></a>
    <button className="signout" onClick={logout} disabled={busy}><LogOut size={15}/>Sign out</button>
    {error && <p className="notice" role="alert">{error}</p>}
  </section>;
}

function AccountPage() {
  const session = useAccount(s => s.session);
  const [register, setRegister] = useState(false), [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [loadError, setLoadError] = useState("");
  const [password, setPassword] = useState("");
  async function checkSession() {
    setLoadError("");
    try { await loadSession(); } catch (e) { setLoadError((e as Error).message); }
  }
  useEffect(() => { void checkSession(); }, []);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || !session?.enabled) return;
    const email = new FormData(e.currentTarget).get("email");
    setBusy(true); setError("");
    try {
      await accountRequest(register ? "register" : "login", "POST", { email, password });
      location.assign(globe);
    } catch (e) { setError((e as Error).message); setBusy(false); }
  }
  function switchMode() {
    setRegister(!register); setPassword(""); setVisible(false); setError("");
  }
  return <main className="account-layout">
    <aside className="cover">
      <a className="wordmark" href="/"><Globe2 size={30} strokeWidth={1.5}/>World Markets <b>Globe</b></a>
      <div className="globe-art" aria-hidden="true"><div className="orbit"/><img src="/account-globe.webp" alt=""/></div>
      <div className="cover-caption"><div className="caption-line"/><p>Your market<br/><em>atlas.</em></p></div>
    </aside>
    <div className="account-body">
      <nav className="back"><a href={globe}><ArrowLeft size={16}/> Back to globe</a></nav>
      {session?.user ? <Watchlist user={session.user}/> : <section className="form-area">
        <h1>{register ? "Create an account" : "Welcome back."}</h1>
        <p className="intro">{register ? "Build a watchlist of the markets you follow." : "Sign in to your market watchlist."}</p>
        <form onSubmit={submit}>
          <label htmlFor="email">Email address</label>
          <input id="email" name="email" type="email" autoComplete="email" placeholder="you@example.com" required maxLength={254}/>
          <label htmlFor="password">Password</label>
          <div className="password-field"><input id="password" name="password" type={visible ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)} autoComplete={register ? "new-password" : "current-password"} placeholder={register ? "Choose a password" : "Enter your password"} required minLength={register ? 12 : 1} maxLength={128} aria-describedby={register ? "hint" : undefined}/>
            <button type="button" aria-label={visible ? "Hide password" : "Show password"} onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={18}/> : <Eye size={18}/>}</button>
          </div>
          {register && <small id="hint">Use at least 12 characters.</small>}
          {error && <p className="notice" role="alert">{error}</p>}
          {session?.enabled === false && <p className="notice" role="status">Accounts are unavailable on this server. You can still explore the globe.</p>}
          {loadError && <p className="notice" role="alert">{loadError} <button type="button" onClick={checkSession}>Retry</button></p>}
          <button className="primary" disabled={busy || !session?.enabled}>{busy ? "Please wait…" : register ? "Create account" : "Sign in"}<ArrowRight size={17}/></button>
        </form>
        <p className="switch">{register ? "Already have an account?" : "New to World Markets Globe?"} <button type="button" onClick={switchMode} disabled={busy}>{register ? "Sign in" : "Create an account"}</button></p>
      </section>}
      <footer><span>World Markets Globe</span><a href="/privacy-and-data/">Privacy and data</a></footer>
    </div>
  </main>;
}
createRoot(document.getElementById("root")!).render(<AccountPage/>);
