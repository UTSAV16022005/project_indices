# Launch MarketAtlas

The public origin is [marketatlas.online](https://marketatlas.online/). The React client, API, market polling and server-sent events run together in one Node service. Keep one process per SQLite file.

## Deploy a preview

1. Confirm the domain spelling, registration status, contact email and nameservers in [Hostinger](https://hpanel.hostinger.com/). If Hostinger requests email verification, use the owner's inbox. Keep verification links and credentials private.
2. [Open the Render deployment](https://render.com/deploy?repo=https://github.com/UTSAV16022005/project_indices/tree/codex/atlas-accounts) and review the service before deploying. If the branch picker appears, select the branch that contains this file and `render.yaml`. You can also create a [Blueprint](https://dashboard.render.com/blueprints) from the repository and select that branch.
3. The Blueprint creates one free Docker web service in Singapore, with automatic deploys disabled. Check the price shown before confirming. The service uses the existing Dockerfile, binds to the platform port and checks readiness at `/healthz`. No MongoDB or login credentials are required. The Blueprint assumes one trusted proxy hop. Check the request path if adding another proxy.
4. Open the service URL assigned by Render. Check `/healthz`, `/api/status` and the data status page. Confirm that demo mode is off, check actual coverage and observation dates, and test the event stream. Data access can differ by hosting network. Review display and redistribution permissions for the feeds you enable before a public launch.

[Free Render services](https://render.com/docs/free) sleep after idle periods. Polling pauses and the SQLite cache and collected history can be lost at restart, redeploy or spin-down. The service seeds available observations again at startup. Watchlists stay in each browser. For sustained use, choose an always-on plan with a [persistent disk](https://render.com/docs/disks) mounted at `/data` and back up `/data/markets.sqlite`. Confirm costs first.

## Connect the domain

Use the [Render custom domain panel](https://render.com/docs/custom-domains) for the deployed service. The Blueprint specifies the root domain. Verify the panel also shows the www redirect. Save a copy of current DNS records before editing them. Use [Hostinger DNS](https://www.hostinger.com/support/1583249-how-to-manage-dns-records-at-hostinger/) if the domain uses Hostinger's nameservers. Otherwise, edit the authoritative DNS provider.

| Type | Name | Value |
| --- | --- | --- |
| A | @ | `216.24.57.1` for Render, subject to the current service instructions |
| CNAME | www | The exact hostname shown on the service, ending in `.onrender.com`, without a scheme or path |

Follow the [current DNS instructions](https://render.com/docs/configure-other-dns) if the service panel differs. Resolve conflicts only for these web hostnames. Preserve unrelated records, especially mail and verification records. Wait for Render to verify the domain and issue HTTPS certificates. Confirm both URLs reach the app with HTTPS and www redirects to the root. Check a direct link such as [Japan](https://marketatlas.online/?market=jpn).

## Submit for indexing

Verify ownership of the domain in [Google Search Console](https://search.google.com/search-console/). Add the TXT value that Google provides at the DNS provider without replacing other TXT records. Once [robots.txt](https://marketatlas.online/robots.txt) and the [sitemap](https://marketatlas.online/sitemap.xml) are public, submit `https://marketatlas.online/sitemap.xml` in the Sitemaps report. Check the home page in URL Inspection. [Google's sitemap guide](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap) explains discovery and indexing.

## Updates

Deploy a tested revision manually in the hosting dashboard. Confirm the active deployment matches the intended Git commit. A new `PUBLIC_ORIGIN` requires a rebuild. For a rollback, restore the previous deployment and confirm the health check, pages and quote status again.
