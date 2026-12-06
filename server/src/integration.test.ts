import test from "node:test";
import assert from "node:assert/strict";
import { startDemo } from "../tests/demo-server.js";
import type { Snapshot } from "../../shared/types.js";

test("demo HTTP endpoints, proxy-aware SSE limits and disconnect recovery", async t => {
  const server = await startDemo({ MAX_SSE_CLIENTS: "2", MAX_SSE_PER_IP: "1", TRUST_PROXY: "loopback" });
  t.after(() => server.stop());
  const get = (path: string, init?: RequestInit) => fetch(server.url + "/api/" + path, init);
  const markets = await get("markets", { headers: { "Accept-Encoding": "br" } });
  assert.equal(markets.headers.get("content-encoding"), "br");
  assert.equal(markets.headers.get("cache-control"), "no-store");
  const snapshot = await markets.json() as Snapshot;
  assert.equal(snapshot.demo, true);
  assert.ok(Date.parse(snapshot.serverTime));
  const us = snapshot.markets.find(m => m.id === "usa")!;
  assert.equal(us.country, "USA");
  assert.equal(us.indexName, "S&P 500");
  const intraday = await get("markets/usa/intraday");
  assert.equal(intraday.status, 200);
  assert.ok(Array.isArray((await intraday.json()).points));
  assert.equal((await get("markets/missing/intraday")).status, 404);
  for (const date of ["bad", "2027-02-30"]) assert.equal((await get("timeline?date=" + date)).status, 400);
  const status = await (await get("status")).json();
  assert.equal(status.markets, snapshot.markets.length);
  assert.equal(status.connections, 0);
  assert.equal(status.providers["Yahoo chart"].consecutiveFailures, 0);

  const one = new AbortController(), two = new AbortController();
  t.after(() => { one.abort(); two.abort(); });
  const events = (ip: string, signal?: AbortSignal) => get("events", {
    headers: { "X-Forwarded-For": ip, "Accept-Encoding": "gzip, br" }, signal,
  });
  const stream = await events("192.0.2.1", one.signal);
  assert.equal(stream.status, 200);
  assert.match(stream.headers.get("content-type")!, /text\/event-stream/);
  assert.equal(stream.headers.get("content-encoding"), null);
  const reader = stream.body!.pipeThrough(new TextDecoderStream()).getReader();
  let frame = "";
  while (!frame.includes("\n\n")) {
    const part = await reader.read();
    assert.equal(part.done, false);
    frame += part.value;
  }
  const [name, data] = frame.split("\n");
  assert.equal(name, "event: snapshot");
  assert.equal(JSON.parse(data.slice(6)).markets.length, status.markets);
  const limited = await events("192.0.2.1");
  assert.equal(limited.status, 429);
  assert.equal(typeof (await limited.json()).error, "string");
  const second = await events("192.0.2.2", two.signal);
  assert.equal(second.status, 200);
  const full = await events("192.0.2.3");
  assert.equal(full.status, 503);
  assert.equal(typeof (await full.json()).error, "string");
  one.abort();
  two.abort();
  for (let i = 0; i < 50; i++) {
    if ((await (await get("status")).json()).connections === 0) break;
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  assert.equal((await (await get("status")).json()).connections, 0);
});
