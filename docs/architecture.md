# Architecture

The browser loads the market registry and latest observations through Express. A server-sent event stream carries changes and a 15-second heartbeat. Each reconnect receives a complete snapshot, so disconnected clients can recover without replaying events.

## Data flow

1. The scheduler evaluates exchange-local sessions in Luxon. Date-specific overrides take precedence over holidays and weekly sessions. Exchange-reported market states have a short lifetime. The local calendar supplies the next session boundaries, lunch breaks and a clipped UTC timeline.
2. The default adapter asks yahoo-finance2 for a batch of regular-session quotes. Missing quotes or histories fall back to Yahoo chart data. The chart parser pairs the observation with the previous distinct trading date and collects real five-minute bars. The Argentine MSCI series is restricted to exchange trading hours because the provider republishes values outside the local session.
3. Where configured, keyed adapters try Twelve Data, Finnhub and Polygon. Zod checks incoming provider structures and normalized records. A failed request retains the last observation. Live indices are due every 25 seconds and closed ones approximately hourly. Opening/closing transitions trigger refreshes. Per-market backoff grows exponentially and Yahoo batch failures receive a separate cooldown.
4. SQLite commits the quote and session points in one transaction. Histories are deduplicated by timestamp and retained for seven sessions per index. A memory cache supplies snapshots. The optional better-sqlite3 driver is preferred when its native binding loads. Node's built-in SQLite driver supports the same database on installations without that binding.
5. React and Zustand apply only changed market records. The UI distinguishes the SSE connection, exchange state, price observation time and upstream failures. The demo adapter uses deterministic fixtures and an isolated in-memory database.

## Rendering

Three.js and three-globe render a white sphere. A fixed country-ID atlas maps each surface pixel to a palette entry, so price updates interpolate a small colour buffer. A separate stroke atlas draws geographic borders at overview scale. At close zoom, a line-segment mesh preserves crisp outlines. The renderer caps pixel density and reuses static geometry. The default view faces Europe, Africa and the Middle East.

Desktop loads Natural Earth 50m geometry. Narrow devices load the 110m asset. Browsers without WebGL2 use a draggable orthographic Canvas map. Live venue markers pulse on the WebGL globe. Reduced motion disables automatic camera movement, pulsing and ticker animation. Fonts, flags and both map resolutions are served locally.

## HTTP interface

| Route | Response |
| --- | --- |
| `GET /api/markets` | Full registry, schedule, latest quote, per-index feed issue and demo state |
| `GET /api/markets/:id/intraday` | Latest quoted session date and chronological observations as Unix milliseconds and index levels |
| `GET /api/status` | Backend timestamp, coverage, active stream count and provider failures |
| `GET /api/timeline?date=YYYY-MM-DD` | Session intervals in elapsed minutes from UTC midnight |
| `GET /api/events` | SSE messages named `snapshot`, `changes` and `heartbeat` |

Express applies Helmet, a configurable CORS allowlist and per-client API rate limits. Pino emits structured startup and polling logs without provider credentials. The production server also serves the Vite build from `client/dist`.

## Verification

On November 22, 2026, the production build passed 12 tests and the Yahoo symbol checker returned usable quotes for all 33 indices. Integration checks exercised the REST API, event-stream snapshot, demo isolation and SQLite recovery across a server restart. Browser checks covered the desktop dashboard, phone layout, Canvas fallback, region filters, historical session strips and market detail charts.

A 150-frame sample during continuous rotation in the desktop preview averaged 60.0 fps. Median frame time was 16.7 ms and the 95th percentile was 16.9 ms with a 1440 × 930 viewport and an 840 × 391 WebGL canvas. Performance varies with hardware, viewport and zoom. The optional keyed adapters still require verification with entitled provider accounts.
