import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, GripVertical, Plus, X } from "lucide-react";
import type { Market, Point } from "../../shared/types";
import type { MarketList } from "../../shared/watchlist";
import { WeeklyTrend } from "./WeeklyTrend";
import { ChangePill } from "./MarketMarks";
import { marketUrl } from "./urls";
import { Flag, Sparkline } from "./Directory";
import { number, signed, direction, shortName } from "./format";
import { Page, useResource } from "./Page";
import { useStore } from "./state";
import { changeList, useLists } from "./watchlists";

function MiniChart({ market }: { market: Market }) {
  const daily = market.quote?.frequency === "eod";
  const url =
    "/api/markets/" + market.id + (daily ? "/history?range=1M" : "/intraday");
  const data = useResource<{
    bars?: { day: string; close: number }[];
    points?: Point[];
    sessionDate?: string;
  }>(url, 60000);
  const points = daily
    ? data.data?.bars?.map((b) => ({ t: Date.parse(b.day), v: b.close }))
    : data.data?.sessionDate === market.quote?.sessionDate
      ? data.data?.points
      : undefined;
  if (!points || points.length < 2)
    return (
      <span
        title={data.error ?? "At least two stored observations are needed."}
      >
        {!data.data && !data.error
          ? "Loading…"
          : data.error
            ? "Unavailable"
            : "No history"}
      </span>
    );
  return (
    <div
      className="watch-spark"
      title={
        daily
          ? "Stored daily levels, last month"
          : "Stored session observations"
      }
    >
      <Sparkline points={points} change={points.at(-1)!.v - points[0].v} />
    </div>
  );
}

export function Watchlist() {
  const lists = useLists(),
    markets = useStore((s) => s.markets);
  const [id, select] = useState("default"),
    [name, setName] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [confirm, setConfirm] = useState(false);
  const dragged = useRef<string | null>(null);
  const list = lists.find((l) => l.id === id) ?? lists[0];
  async function save(before: MarketList | null, after: MarketList | null) {
    setBusy(true);
    setError("");
    try {
      await changeList(before, after);
      select(after?.id ?? "default");
      setConfirm(false);
      setName("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function move(source: string, target: string) {
    const ids = [...list.markets],
      from = ids.indexOf(source),
      to = ids.indexOf(target);
    if (from < 0 || to < 0 || from === to || busy) return;
    ids.splice(from, 1);
    ids.splice(to, 0, source);
    void save(list, { ...list, markets: ids });
  }
  const available = markets
    .filter((m) => !list.markets.includes(m.id))
    .sort((a, b) => a.name.localeCompare(b.name));
  const candidates = ["usa", "ind", "jpn", "gbr", "deu", "aus", "bra", "zaf", "can", "kor", "fra", "mex"]
    .flatMap(mid => available.filter(m => m.id === mid)).slice(0, 6);
  const add = (mid: string) => void save(list, { ...list, markets: [...list.markets, mid] });
  return (
    <Page
      subtitle="Follow indices in your own lists. Changes are saved in this browser."
    >
      <div className="controls watch-tools">
        <label>
          Watchlist
          <select
            aria-label="Watchlist"
            value={list.id}
            onChange={(e) => {
              select(e.target.value);
              setConfirm(false);
              setError("");
            }}
          >
            {lists.map((l) => (
              <option value={l.id} key={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </label>
        <form
          className="controls watch-create"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim() && !busy)
              void save(null, {
                id: crypto.randomUUID(),
                name: name.trim(),
                markets: [],
              });
          }}
        >
          <label>
            New list name
            <input
              maxLength={64}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="List name"
            />
          </label>
          <button className="primary-action" disabled={!name.trim() || busy}><Plus size={16}/>Create list</button>
        </form>
      </div>
      {error && <p role="alert">{error}</p>}
      <section className="watch-active">
      <div className="controls watch-heading">
        <h2 aria-live="polite">{list.name} <small>{list.markets.length} {list.markets.length === 1 ? "index" : "indices"}</small></h2>
        <label>
          <select
            aria-label="Add index"
            value=""
            disabled={busy}
            onChange={(e) => {
              if (e.target.value) add(e.target.value);
            }}
          >
            <option value="">Add an index…</option>
            {available.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} · {m.indexName}
              </option>
            ))}
          </select>
        </label>
        {list.id !== "default" &&
          (confirm ? (
            <>
              <span>Delete {list.name}?</span>
              <button disabled={busy} onClick={() => void save(list, null)}>
                Confirm deletion
              </button>
              <button onClick={() => setConfirm(false)}>Cancel</button>
            </>
          ) : (
            <button onClick={() => setConfirm(true)}>Delete list</button>
          ))}
      </div>
      {list.markets.length > 0 && (
        <div className="wide-table mobile-rows saved-quotes">
          <table className="market-table">
            <thead>
              <tr>
                <th>Order</th>
                <th>Country</th>
                <th>Index</th>
                <th>Trend</th>
                <th className="num">Last</th>
                <th className="num">Chg%</th>
                <th>Remove</th>
              </tr>
            </thead>
            <tbody>
              {list.markets.map((mid, i) => {
                const m = markets.find((item) => item.id === mid),
                  label = m?.indexName ?? mid,
                  q = m?.quote;
                return (
                  <tr
                    key={mid}
                    draggable={!busy}
                    onDragStart={(e) => {
                      dragged.current = mid;
                      e.dataTransfer.setData("text/plain", mid);
                      e.dataTransfer.effectAllowed = "move";
                    }}
                    onDragEnd={() => {
                      dragged.current = null;
                    }}
                    onDragOver={(e) => {
                      if (dragged.current) e.preventDefault();
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (dragged.current) move(dragged.current, mid);
                      dragged.current = null;
                    }}
                  >
                    <td className="row-actions">
                      <GripVertical size={14} aria-hidden="true" />
                      <button
                        disabled={busy || !i}
                        aria-label={"Move " + label + " up"}
                        onClick={() => move(mid, list.markets[i - 1])}
                      >
                        <ArrowUp size={14} />
                      </button>
                      <button
                        disabled={busy || i === list.markets.length - 1}
                        aria-label={"Move " + label + " down"}
                        onClick={() => move(mid, list.markets[i + 1])}
                      >
                        <ArrowDown size={14} />
                      </button>
                    </td>
                    <td>
                      {m ? (
                        <>
                          <Flag m={m} /> {m.name}
                        </>
                      ) : (
                        "Market unavailable"
                      )}
                    </td>
                    <td>{m ? <a href={marketUrl(mid)}>{label}</a> : mid}</td>
                    <td>{m && q ? <MiniChart market={m} /> : "No quote"}</td>
                    <td className="num">{number(q?.level)}</td>
                    <td className={"num " + (q ? direction(q.percent) : "")}>
                      {q ? signed(q.percent) + "%" : "—"}
                    </td>
                    <td className="row-actions">
                      <button
                        disabled={busy}
                        aria-label={"Remove " + label}
                        onClick={() =>
                          void save(list, {
                            ...list,
                            markets: list.markets.filter((v) => v !== mid),
                          })
                        }
                      >
                        <X size={14} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {candidates.length > 0 && <section className="watch-start">
        <h3>{list.markets.length ? "More benchmarks" : "Start following a market"}</h3>
        <p>Choose Add to save an index to <strong>{list.name}</strong>.<span className="trend-note"> Charts show the past week.</span></p>
        <div>
          {candidates.map(m => <button key={m.id} className="watch-candidate" disabled={busy}
            title={"Add " + m.indexName + " to " + list.name}
            aria-label={"Add " + m.indexName + " to " + list.name} onClick={() => add(m.id)}>
            <Flag m={m}/>
            <span className="candidate-label"><b>{shortName(m)}</b>{m.name}</span>
            <span className="candidate-chart"><WeeklyTrend id={m.id}/></span>
            <span className="candidate-price">{number(m.quote?.level)}</span>
            {m.quote && m.quality !== "Stale" ? <ChangePill value={m.quote.percent}/> : <span>{m.quote ? "Stale" : "No quote"}</span>}
            <span className="add-action"><Plus size={15} aria-hidden/>Add</span>
          </button>)}
        </div>
      </section>}
      </section>
    </Page>
  );
}
