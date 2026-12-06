import "./env.js";
import { markets as registry } from "./markets.config.js";
import { providersFor } from "./providers.js";
import { expectedSession } from "./hours.js";
import { DateTime } from "luxon";
const markets = registry.filter(m => providersFor(m).length);
console.log(registry.length - markets.length, "directory entries without a configured feed");
let failed = 0;
for (let i = 0; i < markets.length; i += 3) {
  await Promise.all(
    markets.slice(i, i + 3).map(async (m) => {
      try {
        let o;
        for (const provider of providersFor(m)) {
          try { o = await provider.read(m); break; } catch { /* Try the next mapped provider. */ }
        }
        if (!o) throw Error("All mapped providers unavailable");
        const now = DateTime.utc();
        const expected = expectedSession(m, o.quote.frequency === "eod" ? now.minus({ days: 1 }) : now.minus({ minutes: 25 }));
        const old = expected ? o.quote.sessionDate < expected : +now - Date.parse(o.quote.asOf) > 7 * 86400000;
        console.log(
          [
            old ? "STALE" : "OK",
            m.symbol,
            m.indexName,
            o.quote.sessionDate,
            o.points.length + " observations",
          ].join(" | "),
        );
        if (old) failed++;
      } catch (e) {
        failed++;
        console.error(
          "FAILED | " +
            m.symbol +
            " | " +
            (e instanceof Error ? e.message : "provider error"),
        );
      }
    }),
  );
}
console.log(
  markets.length -
    failed +
    "/" +
    markets.length +
    " feeds passed freshness and response checks",
);
process.exitCode = failed ? 1 : 0;
