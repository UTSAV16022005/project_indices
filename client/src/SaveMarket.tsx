import { useState } from "react";
import { Bookmark, BookmarkCheck } from "lucide-react";
import { changeList, useLists } from "./watchlists";

export function SaveMarket({ id }: { id: string }) {
  const [list] = useLists();
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const saved = list.markets.includes(id);
  async function toggle() {
    setBusy(true); setError("");
    try {
      const markets = saved ? list.markets.filter(mid => mid !== id) : [...list.markets, id];
      await changeList(list, { ...list, markets });
    }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  return <><button className="save-market" title="Saved in this browser" aria-pressed={saved} disabled={busy} onClick={toggle}>
    {saved ? <BookmarkCheck size={14}/> : <Bookmark size={14}/>} {saved ? "Saved to watchlist" : "Save to watchlist"}
  </button>{error && <p role="alert">{error}</p>}</>;
}
