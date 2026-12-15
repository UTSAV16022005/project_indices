# Public market explorer

The current app opens directly to market data. The following captures show the configured feed at the time of the review. Prices and opening hours change over time.

[Map](market-overview.png) · [Globe](page-globe.png) · [Monthly returns](market-month.png) · [Wide desktop](globe-wide.png) · [Mobile](globe-mobile.png) · [Mobile directory](mobile-directory.png) · [Light theme](globe-light.png) · [Search](market-search.png) · [Market detail](market-detail.png)

[Heatmap](page-heatmap.png) · [Compare](page-compare.png) · [Calendar](page-calendar.png) · [Hours](page-hours.png) · [Watchlist](page-watchlist.png) · [Settings](page-settings.png) · [Status](page-status.png)

## Interactive Screener

[Sankey](screener-sankey.png) · [Alluvial](screener-alluvial.png) · [Convergence](screener-convergence.png) · [Flow](screener-flow.png) · [Table](screener-table.png) · [Mobile](screener-mobile.png)

## Earlier design comparisons

Each pair shows the same route, viewport and theme before and after the visual update. The Playwright captures use the development fixture feed and reduced motion for repeatability. Prices and session counts in the images are examples.

| Viewport | Theme | Globe | Heatmap | Screener | Hours |
| --- | --- | --- | --- | --- | --- |
| 1440 × 900 | Dark | [Before](before/globe-1440x900-dark.png) · [After](after/globe-1440x900-dark.png) | [Before](before/heatmap-1440x900-dark.png) · [After](after/heatmap-1440x900-dark.png) | [Before](before/screener-1440x900-dark.png) · [After](after/screener-1440x900-dark.png) | [Before](before/hours-1440x900-dark.png) · [After](after/hours-1440x900-dark.png) |
| 1440 × 900 | Light | [Before](before/globe-1440x900-light.png) · [After](after/globe-1440x900-light.png) | [Before](before/heatmap-1440x900-light.png) · [After](after/heatmap-1440x900-light.png) | [Before](before/screener-1440x900-light.png) · [After](after/screener-1440x900-light.png) | [Before](before/hours-1440x900-light.png) · [After](after/hours-1440x900-light.png) |
| 1920 × 1080 | Dark | [Before](before/globe-1920x1080-dark.png) · [After](after/globe-1920x1080-dark.png) | [Before](before/heatmap-1920x1080-dark.png) · [After](after/heatmap-1920x1080-dark.png) | [Before](before/screener-1920x1080-dark.png) · [After](after/screener-1920x1080-dark.png) | [Before](before/hours-1920x1080-dark.png) · [After](after/hours-1920x1080-dark.png) |
| 1920 × 1080 | Light | [Before](before/globe-1920x1080-light.png) · [After](after/globe-1920x1080-light.png) | [Before](before/heatmap-1920x1080-light.png) · [After](after/heatmap-1920x1080-light.png) | [Before](before/screener-1920x1080-light.png) · [After](after/screener-1920x1080-light.png) | [Before](before/hours-1920x1080-light.png) · [After](after/hours-1920x1080-light.png) |
| 390 × 844 | Dark | [Before](before/globe-390x844-dark.png) · [After](after/globe-390x844-dark.png) | [Before](before/heatmap-390x844-dark.png) · [After](after/heatmap-390x844-dark.png) | [Before](before/screener-390x844-dark.png) · [After](after/screener-390x844-dark.png) | [Before](before/hours-390x844-dark.png) · [After](after/hours-390x844-dark.png) |
| 390 × 844 | Light | [Before](before/globe-390x844-light.png) · [After](after/globe-390x844-light.png) | [Before](before/heatmap-390x844-light.png) · [After](after/heatmap-390x844-light.png) | [Before](before/screener-390x844-light.png) · [After](after/screener-390x844-light.png) | [Before](before/hours-390x844-light.png) · [After](after/hours-390x844-light.png) |

## Reproduce the latest captures

From the repository root, install the workspace dependencies and Chromium, then run the following commands. The script uses an in-memory demo database and a fresh browser profile. Only files under `after/` are replaced.

```sh
npm run build
node --import tsx e2e/screenshots.ts
```
