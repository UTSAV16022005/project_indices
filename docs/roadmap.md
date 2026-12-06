# Market history and replay roadmap

This proposal keeps the existing market IDs, provider symbols, REST responses and SSE events stable. The present single-process deployment can remain the low-cost option. Move to shared services when history retention or multiple API replicas justify the additional operating cost.

## Process boundaries

Run the provider scheduler in one worker. It owns polling cadence, provider quotas, session checks and retry state. API replicas serve requests and maintain browser streams. During failover, a replacement worker acquires a renewable lease with a fencing token. Writes from a worker with a superseded token must be rejected. This avoids duplicate polling and stale overwrites during deploys.

After committing observations in Postgres, publish changes via a transactional outbox. A dispatcher retries unacknowledged outbox rows. Redis holds the latest snapshot and a monotonically increasing version. Atomically update that snapshot and publish its version and delta. Each API subscribes before reading the snapshot, then applies buffered events newer than the snapshot version. Duplicate events can be dropped. A version gap or Redis reconnect triggers a fresh snapshot. Bootstrap an empty Redis instance from the database.

Redis Pub/Sub has low latency and loses messages while subscribers disconnect. Versioned snapshots suit the existing UI's reconnect behaviour. Keep historical replay in the durable store. Retain per-client backpressure limits on each API replica and configure shared IP quotas at the ingress if limits must apply across replicas. Measure worker lag, snapshot age, subscriber resyncs and slow-client disconnects.

## From seven sessions to time-series rows

Keep a stable markets table keyed by the existing market ID and a separate provider-series mapping with instrument, currency and entitlement identifiers. Store observations in an append-only table with these fields:

| Field | Purpose |
| --- | --- |
| Market ID, provider series and interval | Separate instruments, sources, intraday bars and daily closes |
| Observed time (UTC), local session date | Order a series and preserve exchange-local session boundaries |
| Ingested time (UTC), revision ID | Reconstruct which version was available to the dashboard at a given instant |
| Level, previous close, optional OHLC | Store published values with decimal precision and keep missing values nullable |
| Quality, delay and provenance | Preserve indicative, delayed and corrected observations with their source |

Enforce an idempotency key on market ID, provider series, interval, observed time and source revision. For providers without revision numbers, derive a stable key from the normalized payload. Retrying an identical payload then has no effect. Keep revisions when values change. Index market ID and observed time for chart range scans, and ingestion time with revision ID for deterministic replay. Read the latest eligible revision for each observation at the requested cutoff.

Start with standard Postgres time partitions. Timescale hypertables and continuous aggregates simplify retention, compression and downsampling at higher volume, with extra extension and hosting requirements. Benchmark representative range queries and record storage cost before adopting the extension.

## History and replay experience

Offer bounded, paginated date-range queries with server-selected bar resolution. Overlay the local trading session and distinguish missing bars, lunch breaks and market closures. A replay reads a starting snapshot and applies revisions in ingestion order up to the simulated clock. Keep observed timestamps visible. Calendar-version and source-selection history are also needed to reproduce the status and price a viewer actually saw. Imported old session blobs lack their original arrival times. Mark that history as reconstructed and limit point-in-time replay to periods with recorded ingestion times.

## Licensing and retention

Inventory each series and its rights holder. Obtain written terms for display territory and audience, delay, caching, history retention, charts, replay, export and onward distribution. Record attribution, expiry dates and agreed deletion periods by provider series. Forecast vendor cost per user or venue alongside storage costs. API access alone does not establish redistribution rights.

Apply entitlements before returning a snapshot, chart, replay or stream delta. Keep restricted series out of public Redis channels. Prevent cached responses crossing entitlement groups. Test revocation, cache invalidation and expiry, including exports, aggregates and backups. Begin public history with series explicitly cleared for that use.

## Migration order and rollback

1. **Inventory and measure.** Confirm permissions, latency targets, query windows and retention. Capture representative SQLite snapshots for comparison.
2. **Introduce row storage in shadow mode.** Keep SQLite authoritative. Backfill its retained seven sessions, preserving known timestamps and marking unknown provenance. Journal live writes for retry. Compare per-market session counts, timestamps, levels and recovery after restarts.
3. **Extract the worker.** Move the existing scheduler behind a single-owner switch, then validate quotas, retries and exchange transitions. Switch ownership back to the in-process poller on failure.
4. **Introduce Redis and fan-out.** Shadow snapshots first, then canary one API replica. Exercise worker failure, Redis restarts, throttled clients and missed events. Fall back to the single-process API while comparing observable results.
5. **Switch durable reads.** Canary Postgres intraday reads against SQLite. Keep the old write path through a documented rollback window. Retire the JSON blobs after parity checks and a successful backup restore.
6. **Release history, then replay.** Start with a licensed cohort. Verify backfill provenance, correction ordering, access revocation, query latency and retention deletion before increasing coverage. Roll back individual features independently of live quotes.
