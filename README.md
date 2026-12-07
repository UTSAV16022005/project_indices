# World Markets Globe

[![CI](https://github.com/UTSAV16022005/project_indices/actions/workflows/ci.yml/badge.svg)](https://github.com/UTSAV16022005/project_indices/actions/workflows/ci.yml)

An interactive globe with a searchable directory of 249 ISO-coded countries and territories and five additional map areas. Select a place to center its outline and see its market details. The app tracks equity-market records in 172 countries and territories, including regional exchanges and venues whose current equity listings are unconfirmed. The default configuration retrieved 93 quotes across 89 jurisdictions in the last coverage check. Each quote shows its provider and observation date. [Country-by-country coverage](docs/coverage.md)

![World Markets Globe dashboard with the globe, market directory and session timeline](docs/overview.jpg)

## Features

- Select a country on the globe or find it in the directory to center its boundaries and inspect its exchanges.
- Filter by session status and region, inspect benchmark changes and share a market through its URL.
- Explore exchange-local holidays, early closes, lunch breaks and the UTC session timeline.
- Read each quote's provider and observation time, including when a feed goes stale.
- Use the WebGL globe or its Canvas fallback, with locally stored display preferences.
- Create an account, save markets from their detail panels and reopen them from your watchlist.

## Workspace pages

Open the navigation rail on desktop or the bottom tabs on mobile. Pin the rail to keep its labels visible. Press Ctrl/Cmd+K to find a page or market, or press `?` for shortcuts. Market links such as `/?market=jpn` open the same detail panel from any page.

| Page | What you can do | Preview |
| --- | --- | --- |
| Globe `/` | Explore the map, directory, movers and session timeline. | [Globe](docs/screenshots/page-globe.png) |
| Heatmap `/heatmap` | Group equal-size index tiles by region or session, change the return period and open a market. | [Heatmap](docs/screenshots/page-heatmap.png) |
| Screener `/screener` | Search, sort, select columns and export filtered indices to CSV. The URL preserves the view. | [Screener](docs/screenshots/page-screener.png) |
| Compare `/compare?compare=usa,jpn,ind` | Compare up to five rebased indices and daily-return correlations for overlapping observations. | [Compare](docs/screenshots/page-compare.png) |
| Calendar `/calendar` | Inspect exchange holidays, early closes and calendar coverage. Export the filtered month as an iCalendar file. | [Calendar](docs/screenshots/page-calendar.png) |
| Hours `/hours` | View exchange clocks, lunch breaks and the next scheduled transition. | [Hours](docs/screenshots/page-hours.png) |
| Data status `/status` | Inspect provider health, market data quality and observation dates. | [Data status](docs/screenshots/page-status.png) |
| Settings `/settings` | Change display preferences, number format, market-detail time zone and landing page, or reset panel sizes and the rail pin. | [Settings](docs/screenshots/page-settings.png) |
| Watchlist `/watchlist` | Create named lists, add or remove indices and reorder by dragging or using arrow buttons. Guests save lists in this browser. Signed-in accounts store them in MongoDB. | [Watchlist](docs/screenshots/page-watchlist.png) |

Screenshots use the development fixture feed. Production comparison history comes from SQLite. `GET /api/markets/:id/history?range=1M` accepts `1M`, `6M`, `YTD` and `1Y`. It returns the last stored level for each available session in date order. A current session's level can still change. Existing installations recover available sessions from their intraday cache. Missing observations appear as gaps in coverage, and periods without a usable baseline have no reported return.

## Architecture

```mermaid
flowchart LR
    Feeds[Providers and exchange bulletins] --> Poller[Express poller]
    Poller --> Cache[Latest observations in memory]
    Poller --> SQLite[(SQLite)]
    SQLite -->|Restore on startup| Cache
    Calendars[Exchange calendars] --> API[REST and SSE]
    Cache --> API
    API --> UI[React dashboard]
    UI --> Globe[Three.js or Canvas globe]
```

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
| `npm test` | Run unit, geography, API, SSE and SQLite recovery tests |
| `npm run test:e2e` | Build the client and exercise WebGL and Canvas in Playwright Chromium |
| `npm run check:symbols` | Request history for every configured symbol, validate the response, and flag missing or stale feeds |
| `npm run build` | Type-check and build both workspaces |
| `npm start` | Serve the built frontend and API on [port 4100](http://127.0.0.1:4100/) |

Install the test browser once with `npx playwright install chromium`. On a minimal Linux host use `npx playwright install --with-deps chromium`.

## Configuration

Copy `.env.example` to `.env` in the repository root to override defaults.

| Variable | Meaning |
| --- | --- |
| `PORT` / `HOST` | Express listen port and address |
| `MONGODB_URI` / `MONGODB_DB` | Server-only account database connection and database name (default `world_markets`). With no URI, guest access remains available. |
| `SQLITE_PATH` | Persistent database path, relative to the repository root or absolute. Default is `server/data/markets.sqlite` |
| `TRUST_PROXY` | Default `false`. Prefer trusted proxy IPs or CIDRs (comma separated). A hop count is supported on fixed-length paths; `true` means one hop. Restrict direct access to Express and configure the edge to overwrite forwarded headers. Rate limits use the resulting client IP. |
| `MAX_SSE_CLIENTS` / `MAX_SSE_PER_IP` | Concurrent stream limits per server (1000) and per client IP (10) |
| `PUBLIC_ORIGIN` | Build-time public HTTP(S) origin for absolute canonical and social preview URLs. Local builds use relative URLs. |
| `CORS_ORIGIN` | Comma-separated browser origins allowed to read the API |
| `MOCK_MODE` | Enable development fixtures. Requires `NODE_ENV=development` |
| `TWELVE_DATA_KEY`, `FINNHUB_KEY`, `POLYGON_KEY` | Optional server-side failover credentials. Index coverage depends on the provider account and symbol mapping |
| `TRADING_ECONOMICS_KEY` | Optional historical market-data access for 22 mapped national benchmarks. Each lookup requires a unique country and benchmark match |
| `MSCI_LICENSED` | Set to `true` if your licence covers the configured MSCI daily series and intended display |

The [market registry](server/src/markets.config.ts) includes [eastern](server/src/coverage.east.ts) and [western](server/src/coverage.west.ts) venue directories. Entries identify the jurisdiction, venue, benchmark where available, local time zone, and source. Countries sharing a regional exchange display its shared benchmark. Directory entries can be selected even when a quote or trading calendar is unavailable.

The default feeds use Yahoo Finance and published exchange or federation data. Exchange bulletins supply dated daily closes. For additional national benchmarks, request stock-index historical API access from [Trading Economics](https://tradingeconomics.com/api/pricing.aspx). Its observations are labelled indicative. For a backup on existing mapped indices, [Twelve Data](https://twelvedata.com/register) offers a basic account. Entitlements vary by instrument and plan. Copy the credential into the matching variable in the root `.env` and restart Express. Credentials stay server-side.

## Connect accounts to MongoDB Atlas

1. In Atlas Data Explorer, open **Create Database** for your cluster. Enter **world_markets** for Database Name and **users** for Collection Name. Leave **Time-Series** unchecked and select **Create Database**. The app creates the sessions collection and indexes on first account use.
2. Under **Database Access**, add a password-authenticated database user for the app. Give it the **readWrite** role scoped to **world_markets**. Use this database username and password in the connection string. [Atlas database users](https://www.mongodb.com/docs/atlas/security-add-mongodb-users/)
3. Under **Network Access**, add your development machine’s public IP. For deployment, add the outbound IP addresses of your application host. [Atlas IP access list](https://www.mongodb.com/docs/atlas/security/ip-access-list/)
4. On **Cluster0**, choose **Connect → Drivers → Node.js** and copy the connection string. Replace the credential placeholders with your database credentials, percent-encoding special characters in the username or password. Keep the supplied hostname and query options. [Atlas driver connection guide](https://www.mongodb.com/docs/atlas/driver-connection/)
5. Put the complete URI in `MONGODB_URI` in the root `.env`. Set `MONGODB_DB=world_markets`. Keep the URI private.
6. Restart `npm run dev`. Open [the local login page](http://127.0.0.1:5173/login/), choose **Create an account**, then open a market and select **Save to watchlist**. Open **My account** to see it. Atlas Data Explorer will show the account in **users** and its session in **sessions**.

## Deployment

For accounts, set `MONGODB_URI` as a secret on your hosting platform and `MONGODB_DB=world_markets`. Set `NODE_ENV=production` and serve the app and API at the same HTTPS origin so browsers can use the secure session cookie. The Docker image already sets production mode.

For a Node deployment, set `PUBLIC_ORIGIN` to the site's public origin before building. Run `npm ci`, `npm run build` and `npm start`. Set `HOST=0.0.0.0` inside containers or when the platform needs an external bind. Set `SQLITE_PATH` to a writable persistent disk. Keep one server process per database.

With Docker Compose, configure provider credentials in the environment or the root `.env` and run `docker compose up --build -d`. The bundled service binds to all interfaces inside the container, exposes port 4100 on the host's loopback interface and persists SQLite in the `markets` volume. Check `docker compose ps` for health. A reverse proxy on the host can forward HTTPS traffic to this port.

Set `TRUST_PROXY` to the addresses or CIDRs of the actual proxy chain and restrict direct access to the backend. Disable proxy buffering for `/api/events` and allow idle intervals longer than the 15-second heartbeat. Hashed assets can be cached for a year. Preserve the server's cache headers for HTML and API responses.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Quotes or sessions look old | Inspect the observation time, provider status at `/api/status` and the supported calendar range. Demo mode is identified in the UI. |
| Streams reconnect or pause | Check buffering and idle timeouts. HTTP 429 can mean a per-IP cap or API rate limit. HTTP 503 on the events route means the global stream cap was reached. Verify proxy trust before increasing limits. |
| Cache disappears after redeploy | Check the volume mount, the server user's write access and `SQLITE_PATH`. Demo mode uses memory. |
| Port already in use | Stop the development server or set a different `PORT` before launching. |
| Share cards lack an image | Set the public origin at build time, rebuild and verify that the resulting absolute `/og.jpg` URL is accessible to crawlers. |

## Using the globe

Drag to rotate, scroll or pinch to zoom, or use the zoom and reset controls. Select a country to center its full outline and open its market details. Tickers, directory rows and timeline entries also select markets. On a phone, details open in a bottom sheet. The address bar preserves the market, search, region, and status filters.

The legend expresses percentage change against the previous trading close. Closed markets retain muted session colours. The live advancing and declining totals use current-session observations. A flat or pending index contributes to neither total. Display settings persist locally, including theme, palette, day/night shading, follow-the-sun and idle rotation.

The timeline uses UTC midnight boundaries. Sessions that cross midnight appear on both dates, and lunch breaks leave gaps. Change the date to inspect another trading day or expand the timeline to see every matching index.

## Coverage and maintenance

Verified calendar ranges vary by venue. The NYSE and the exported coverage calendars extend through 2027. The [calendar audit](NOTES.md) lists outstanding exchanges and their cutoffs. Refresh them annually and after special exchange notices. Several venues use randomized auction times, and the registry rounds these to scheduled boundaries. The source notes identify provisional closures, including year-end sessions and Egypt's calendar sources.

- [Americas and European exchange sources](docs/atlantic.md)
- [Asia-Pacific, Middle Eastern and African exchange sources](docs/eastern.md)
- [Initial quote provenance and corrected provider symbols](docs/initial-quotes.md)
- [Natural Earth geography](docs/map.md)
- [Architecture and API](docs/architecture.md)

Data may be delayed. For information only, not financial advice.

## License and attribution

The application is licensed under the [MIT license](LICENSE). Bundled flag-icons assets carry their [own MIT license](client/public/flags/LICENSE). Market data is subject to provider terms. The dashboard footer links to the privacy and data page.
