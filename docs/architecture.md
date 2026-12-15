# Architecture

The browser loads the market registry and latest observations through Express. A server-sent event stream carries changes and a 15-second heartbeat. Each reconnect receives a complete snapshot, so disconnected clients can recover without replaying events.

## Data flow

1. The scheduler evaluates exchange-local sessions in Luxon. Date-specific overrides take precedence over holidays and weekly sessions. Exchange-reported market states expire after 90 seconds. A regular-session flag can only indicate an open exchange during a scheduled interval. The local calendar supplies the next session boundaries, lunch breaks and a clipped UTC timeline.
2. The default adapter asks yahoo-finance2 for a batch of regular-session quotes. Missing quotes or histories fall back to Yahoo chart data. The chart parser pairs the observation with the previous distinct trading date and collects real five-minute bars. The Argentine MSCI series is restricted to exchange trading hours because the provider republishes values outside the local session.
3. Where configured, keyed adapters try Twelve Data, Finnhub and Polygon. Zod checks incoming provider structures and normalized records. A failed request retains the last observation. Live indices are due every 25 seconds and closed ones approximately hourly. Opening/closing transitions trigger refreshes. Per-market backoff grows exponentially and Yahoo batch failures receive a separate cooldown.
4. SQLite commits the quote, session points and any dated daily levels in one transaction. Intraday observations are deduplicated by timestamp and retained for seven sessions per index. Daily levels are stored separately and can be queried over the last year. A memory cache supplies snapshots. The optional better-sqlite3 driver is preferred when its native binding loads. Node's built-in SQLite driver supports the same database on installations without that binding.
5. React and Zustand apply only changed market records. The UI distinguishes the SSE connection, exchange state, price observation time and upstream failures. The demo adapter uses deterministic fixtures and an isolated in-memory database.

## Rendering

Three.js renders the globe with a theme-specific palette. A country-ID atlas maps each surface pixel to a palette entry, so quote updates only need a small colour buffer. Hover and selection outline the country without changing the colour of the underlying price move. A separate stroke atlas draws geographic borders at overview scale. At close zoom, a line-segment mesh preserves crisp outlines. The renderer caps pixel density and reuses static geometry. The default view faces Europe, Africa and the Middle East.

Desktop loads Natural Earth 50m geometry. Narrow devices load the 110m asset. Browsers without WebGL2 use a draggable orthographic Canvas map. Reduced motion disables automatic camera movement and ticker animation. Fonts, flags and both map resolutions are served locally.

The WebGL shader samples [Natural Earth shaded relief](https://www.naturalearthdata.com/downloads/50m-raster-data/50m-shaded-relief/) for terrain detail separately from country IDs. Labels are projected from exchange coordinates, clipped to the front hemisphere and checked for collisions in screen space. They can be turned off under Layers.

Watchlists and preferences use browser storage. There is no account service, credential form or session cookie. Legacy sign-in routes only redirect to a validated local market link.

## HTTP interface

| Route | Response |
| --- | --- |
| `GET /api/markets` | Full registry, schedule, latest quote, per-index feed issue and demo state |
| `GET /api/markets/:id/intraday` | Latest quoted session date and chronological observations as Unix milliseconds and index levels |
| `GET /api/markets/:id/history?range=1M` | Dated daily index levels from SQLite for 1M, 6M, YTD or 1Y. An in-progress session may still change. |
| `GET /api/ticker-trends` | Up to 56 sampled prices from the latest session of each major index. Cached for 30 seconds. |
| `GET /api/weekly-closes` | Up to seven calendar days of levels ending on each quoted market's session date, with at least two observations per series |
| `GET /api/returns` | Percentage changes from available weekly, monthly and year-to-date baselines |
| `GET /api/status` | Backend timestamp, coverage, active stream count and provider failures |
| `GET /api/timeline?date=YYYY-MM-DD` | Session intervals in elapsed minutes from UTC midnight |
| `GET /api/events` | SSE messages named `snapshot`, `changes` and `heartbeat` |

Express applies Helmet, a configurable CORS allowlist and per-client API rate limits. Pino emits structured startup and polling logs without provider credentials. The production server also serves the Vite build from `client/dist`.

## Verification

For test and build results on each push and pull request, [see CI](https://github.com/UTSAV16022005/project_indices/actions/workflows/ci.yml). Browser smoke tests exercise directory selection and deep links in WebGL and Canvas. Keyed provider coverage depends on account entitlements.
