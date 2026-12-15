# MarketAtlas

[Launch guide](docs/launch.md) · [Render preview configuration](render.yaml)

[![CI](https://github.com/UTSAV16022005/project_indices/actions/workflows/ci.yml/badge.svg)](https://github.com/UTSAV16022005/project_indices/actions/workflows/ci.yml)

Explore market returns on a world map or an interactive globe. The directory covers 249 ISO-coded countries and territories and five additional map areas. It tracks equity-market records in 172 countries and territories, including regional exchanges and venues whose current equity listings are unconfirmed. Each quote shows its provider and observation date. Data status shows current coverage. [Country-by-country coverage](docs/coverage.md)

![Interactive globe with index returns and searchable directory](docs/screenshots/page-globe.png)

## Features

- Start on the 3D globe and switch to Map to see every region at once. Select a country or search the directory to inspect its exchanges.
- Choose Day, 1W, 1M or YTD to update the map, ranking and regional counts. Choose a regional bar to narrow the view. Stale and unavailable returns are excluded from rankings and breadth calculations.
- Filter by session status and region, inspect benchmark changes and share a market through its URL.
- Explore exchange-local holidays, early closes and lunch breaks in Calendar and Hours.
- Read each quote's provider and observation time, including when a feed goes stale.
- Use the WebGL globe or its Canvas fallback, with locally stored display preferences.
- Inspect a price chart with the pointer or keyboard, switch benchmarks within a country, or open Compare from the detail panel.
- Create named watchlists immediately. Lists and preferences stay in this browser.

## Workspace pages

Use the top navigation on desktop or the bottom tabs on mobile. **More → Pin sidebar** keeps all pages and exchange clocks visible on desktop. Press Ctrl/Cmd+K to find a page or market, or press `?` for shortcuts. Market links such as `/?market=jpn` open a market directly. The browser remembers the last projection. The URL can override it with `/?view=map&period=1M` or `/?view=globe`.

| Page | What you can do | Preview |
| --- | --- | --- |
| Overview `/` | Select a country, sort the directory by name, price or change, and inspect watchlists and movers. | [Map](docs/screenshots/market-overview.png) · [Globe](docs/screenshots/page-globe.png) |
| Heatmap `/heatmap` | Group equal-size tiles by region or session. Arrows and signed percentages show direction. Group averages exclude missing and stale returns. | [Heatmap](docs/screenshots/page-heatmap.png) |
| Screener `/screener` | Explore four interactive diagrams or switch to a sortable table. Search, filter and export matching entries to CSV. | [Sankey](docs/screenshots/screener-sankey.png) |
| Compare `/compare?compare=usa,jpn,ind` | Compare up to five rebased indices. Inspect daily closes on the chart and compare actual coverage dates and daily-return correlations. | [Compare](docs/screenshots/page-compare.png) |
| Calendar `/calendar` | Inspect exchange holidays, early closes and calendar coverage. Export the filtered month as an iCalendar file. | [Calendar](docs/screenshots/page-calendar.png) |
| Hours `/hours` | View exchange clocks, lunch breaks and the next scheduled transition. | [Hours](docs/screenshots/page-hours.png) |
| Data status `/status` | Inspect provider health, market data quality and observation dates. | [Data status](docs/screenshots/page-status.png) |
| Settings `/settings` | Change display preferences, number format, market-detail time zone and landing page, or reset panel sizes and the rail pin. | [Settings](docs/screenshots/page-settings.png) |
| Watchlist `/watchlist` | Create named lists, add or remove indices and reorder by dragging or using arrow buttons. Lists persist locally. | [Watchlist](docs/screenshots/page-watchlist.png) |

[Compare the Globe, Heatmap, Screener and Hours before and after the visual update](docs/screenshots/README.md) at desktop and phone sizes in both themes.

### Reading the Screener

Each market entry counts once, including entries that share a benchmark. Ribbon width measures how many entries follow a path. The charts do not measure investment flows, traded volume or market cap.

| View | What it shows |
| --- | --- |
| [Sankey](docs/screenshots/screener-sankey.png) | Ribbon colours follow the return or data status at the right edge. Select a path to filter the list, or hover or focus a market to trace it. |
| [Alluvial](docs/screenshots/screener-alluvial.png) | Each ribbon follows the same markets across day, week, month and year-to-date return windows. All four windows end at each market’s latest quote. |
| [Convergence](docs/screenshots/screener-convergence.png) | Regional shares of advancing markets combine into the overall share. The denominator includes flat returns and excludes stale or missing data. |
| [Flow](docs/screenshots/screener-flow.png) | See which markets have a quote and which lack a benchmark, need a feed or are waiting for a price. |
| [Table](docs/screenshots/screener-table.png) | Sort prices, changes and exchange times, and pick columns for a CSV export. |

Select a ribbon or label to narrow the market list and CSV export. Hover over a result or focus its link to trace its path. Press Escape in the chart or list to clear a selection. Copy the URL to share the current filters, diagram and selection. For example, `/screener?view=sankey&period=1W&region=Europe` shows European markets split by weekly performance. Membership updates with the feed.

The [overview](docs/screenshots/page-globe.png) shows the redesigned interface with the local quote feed. The before and after screenshots use the development fixture feed. The [market detail](docs/screenshots/market-detail.png), Compare, Calendar, Data status, Settings and Watchlist examples use a local server with the configured feeds and an isolated browser profile. The detail chart and Compare use the same SQLite history. `GET /api/markets/:id/history?range=1M` accepts `1M`, `6M`, `YTD` and `1Y`. It returns the last stored level for each available session in date order. A current session's level can still change. The server imports available sessions from its intraday cache. The Yahoo chart adapter requests up to one year of daily levels on first use, then refreshes the latest month. Other feeds can have shorter coverage. Missing observations appear as gaps in coverage, and periods without a usable baseline have no reported return.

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
| `SQLITE_PATH` | Persistent database path, relative to the repository root or absolute. Default is `server/data/markets.sqlite` |
| `TRUST_PROXY` | Default `false`. Prefer trusted proxy IPs or CIDRs (comma separated). A hop count is supported on fixed-length paths; `true` means one hop. Restrict direct access to Express and configure the edge to overwrite forwarded headers. Rate limits use the resulting client IP. |
| `MAX_SSE_CLIENTS` / `MAX_SSE_PER_IP` | Concurrent stream limits per server (1000) and per client IP (10) |
| `PUBLIC_ORIGIN` | Build-time HTTP(S) origin for canonical links, share cards, robots.txt and the sitemap. Defaults to Render's assigned URL on Render, and `https://marketatlas.site` elsewhere. Set this to your verified origin before launch. |
| `CORS_ORIGIN` | Comma-separated browser origins allowed to read the API |
| `MOCK_MODE` | Enable development fixtures. Requires `NODE_ENV=development` |
| `TWELVE_DATA_KEY`, `FINNHUB_KEY`, `POLYGON_KEY` | Optional server-side failover credentials. Index coverage depends on the provider account and symbol mapping |
| `TRADING_ECONOMICS_KEY` | Optional historical market-data access for 10 additional benchmarks and 12 backups. Each lookup requires a unique country and benchmark match |
| `MSCI_LICENSED` | Set to `true` if your licence covers the configured MSCI daily series and intended display |

The [market registry](server/src/markets.config.ts) includes [eastern](server/src/coverage.east.ts) and [western](server/src/coverage.west.ts) venue directories. Entries identify the jurisdiction, venue, benchmark where available, local time zone, and source. Countries sharing a regional exchange display its shared benchmark. Directory entries can be selected even when a quote or trading calendar is unavailable.

The default feeds use Yahoo Finance and published exchange or federation data. Exchange bulletins supply dated daily closes. For additional national benchmarks, request stock-index historical API access from [Trading Economics](https://tradingeconomics.com/api/pricing.aspx). Its observations are labelled indicative. For a backup on existing mapped indices, [Twelve Data](https://twelvedata.com/register) offers a basic account. Entitlements vary by instrument and plan. Copy the credential into the matching variable in the root `.env` and restart Express. Credentials stay server-side.

## Deployment

This version is public and has no sign-in flow or account API. It uses SQLite for the market cache. Watchlists and display settings stay in local storage for the current browser and origin. Clearing site data removes them. Old login links redirect to the globe and preserve valid market IDs.

For an upgrade, remove any legacy MongoDB connection variables from the hosting configuration. This release does not migrate or delete existing account records. Review retention separately before retiring an old database.

Set `NODE_ENV=production` and serve the site and API from the same HTTPS origin. The Docker image already sets production mode.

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

Choose a region from the globe title or open one of the index labels. Use Layers to turn labels off. Drag to rotate, scroll or pinch to zoom, or use the zoom and reset controls. Select a country to center its full outline and open its market details. Tickers and directory rows also select markets. The ticker shows sampled prices from the latest session. Directory charts show the most recent quoted week. The percentage beside a chart shows that session's change. Select a directory column heading to change the order, select it again to reverse the order, then select it a third time to restore the largest absolute changes first. On a phone, scroll down from the map to inspect the chart, quote source and observation time. The expand button gives the map the whole screen. Press Escape or use the same button to return. The address bar preserves the market, search, region, and status filters.

The seven-step legend shows the change from the previous close and saturates at ±2%. Separate neutral fills identify markets without a quote and untracked areas. Breadth counts the share of positive changes among open indices with a current-session price. When all known sessions are closed, the summary uses the latest closes. Stale quotes are excluded in either mode and unchanged prices count as flat. Display settings persist locally, including theme, palette, day/night shading, follow-the-sun and idle rotation.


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
