import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { root } from "./env.js";

test("SQLite restores the persisted quote and session points in a fresh process", t => {
  const dir = mkdtempSync(join(tmpdir(), "market-cache-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const run = (script: string) => execFileSync(process.execPath,
    ["--import", "tsx", "--input-type=module", "-e", script], {
      cwd: root, encoding: "utf8", env: { ...process.env, MOCK_MODE: "false", SQLITE_PATH: join(dir, "quotes.sqlite") },
    });
  const quote = {
    level: 102, previousClose: 100, open: null, high: null, low: null, change: 2, percent: 2,
    asOf: "2026-11-20T16:00:00.000Z", sessionDate: "2026-11-20", delayed: true, source: "fixture",
  };
  const obs = { quote, points: [{ t: Date.parse(quote.asOf), v: quote.level }] };
  run(`import { persist, closeDb } from "./server/src/storage.ts";
    persist("fixture", ${JSON.stringify(obs)}); closeDb();`);
  const recovered = run(`import { cache, history, closeDb } from "./server/src/storage.ts";
    const quote = cache.get("fixture");
    console.log(JSON.stringify({quote, points: history("fixture", quote.sessionDate)})); closeDb();`);
  assert.deepEqual(JSON.parse(recovered), obs);
});
