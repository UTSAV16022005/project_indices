# World Markets Globe

An interactive globe with a searchable directory of 249 ISO-coded countries and territories and five additional map areas. Select a place to center its outline and see its market details. The app tracks equity-market records in 172 countries and territories, including regional exchanges and venues whose current equity listings are unconfirmed. The default configuration retrieved 93 quotes across 89 jurisdictions in the last coverage check. Each quote shows its provider and observation date. [Country-by-country coverage](docs/coverage.md)

## Run locally

Install Node.js 22.16 or newer and npm. From the repository root, run:

```sh
npm install
npm run dev
```

Open [the development app](http://127.0.0.1:5173/). Vite proxies API and event-stream requests to Express on port 4100. The server seeds an empty database from a genuine November 2026 snapshot, then checks providers immediately. Quotes retain their original timestamps through refresh failures and restarts.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start React and Express with hot reload |
| `npm run demo` | Start explicitly labelled development fixtures in a separate in-memory database |
| `npm test` | Run calendar and normalisation regression tests |
| `npm run check:symbols` | Request history for every configured symbol, validate the response, and flag missing or stale feeds |
| `npm run build` | Type-check and build both workspaces |
| `npm start` | Serve the built frontend and API on [port 4100](http://127.0.0.1:4100/) |

Stop the development processes before starting the production server on the same port. The default bind address is loopback. For a hosted Node deployment, set `HOST=0.0.0.0`, supply a persistent disk for SQLite, and configure the reverse proxy to stream SSE without buffering.

## Configuration

Copy `.env.example` to `.env` in the repository root to override defaults.

| Variable | Meaning |
| --- | --- |
| `PORT` / `HOST` | Express listen port and address |
| `SQLITE_PATH` | Persistent database path, relative to the repository root or absolute. Default is `server/data/markets.sqlite` |
| `TRUST_PROXY` | Default `false`. Prefer trusted proxy IPs or CIDRs (comma separated). A hop count is supported on fixed-length paths; `true` means one hop. Restrict direct access to Express and configure the edge to overwrite forwarded headers. Rate limits use the resulting client IP. |
| `CORS_ORIGIN` | Comma-separated browser origins allowed to read the API |
| `MOCK_MODE` | Enable development fixtures. Requires `NODE_ENV=development` |
| `TWELVE_DATA_KEY`, `FINNHUB_KEY`, `POLYGON_KEY` | Optional server-side failover credentials. Index coverage depends on the provider account and symbol mapping |
| `TRADING_ECONOMICS_KEY` | Optional historical market-data access for 22 mapped national benchmarks. Each lookup requires a unique country and benchmark match |
| `MSCI_LICENSED` | Set to `true` if your licence covers the configured MSCI daily series and intended display |

The [market registry](server/src/markets.config.ts) includes [eastern](server/src/coverage.east.ts) and [western](server/src/coverage.west.ts) venue directories. Entries identify the jurisdiction, venue, benchmark where available, local time zone, and source. Countries sharing a regional exchange display its shared benchmark. Directory entries can be selected even when a quote or trading calendar is unavailable.

The default feeds use Yahoo Finance and published exchange or federation data. Exchange bulletins supply dated daily closes. For additional national benchmarks, request stock-index historical API access from [Trading Economics](https://tradingeconomics.com/api/pricing.aspx). Its observations are labelled indicative. For a backup on existing mapped indices, [Twelve Data](https://twelvedata.com/register) offers a basic account. Entitlements vary by instrument and plan. Copy the credential into the matching variable in the root `.env` and restart Express. Credentials stay server-side.

## Using the globe

Drag to rotate, scroll or pinch to zoom, or use the zoom and reset controls. Select a country to center its full outline and open its market details. Tickers, directory rows and timeline entries also select markets. On a phone, details open in a bottom sheet. The address bar preserves the market, search, region, and status filters.

The legend expresses percentage change against the previous trading close. Closed markets retain muted session colours. The live advancing and declining totals use current-session observations. A flat or pending index contributes to neither total. Display settings persist locally, including theme, palette, day/night shading, follow-the-sun and idle rotation.

The timeline uses UTC midnight boundaries. Sessions that cross midnight appear on both dates, and lunch breaks leave gaps. Change the date to inspect another trading day or expand the timeline to see every matching index.

## Coverage and maintenance

Exchange calendar exceptions cover 2026 and selected year-end carryovers. Refresh them annually and after special exchange notices. Several venues use randomized auction times, and the registry rounds these to scheduled boundaries. The source notes identify provisional closures, including year-end sessions and Egypt's calendar sources.

- [Americas and European exchange sources](docs/atlantic.md)
- [Asia-Pacific, Middle Eastern and African exchange sources](docs/eastern.md)
- [Initial quote provenance and corrected provider symbols](docs/initial-quotes.md)
- [Natural Earth geography](docs/map.md)
- [Architecture and API](docs/architecture.md)

Data may be delayed. For information only, not financial advice.
