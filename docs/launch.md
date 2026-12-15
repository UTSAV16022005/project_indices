# Launch MarketAtlas on Namecheap

## First deployment

1. Use **Hosting List → Go to cPanel → Setup Node.js App → Create Application**. Select Node.js 24 and Production. Enter `marketatlas` as the application root, select `marketatlas.site` with an empty path and set the startup file to `app.js`. Leave environment variables empty. Click **Create**. [Namecheap Node.js setup](https://www.namecheap.com/support/knowledgebase/article.aspx/10047/2182/how-to-work-with-the-setup-nodejs-app-plugin/)
2. Open **File Manager → Home → marketatlas**. Upload `output/marketatlas-cpanel.zip` and extract it directly into that directory, replacing the cPanel sample `app.js`. Check that `app.js`, `package.json`, `server` and `client` sit together. Keep the cPanel-managed `node_modules` link intact. Keep the application outside `public_html`.
3. Return to **Setup Node.js App**, edit the application and select **Run NPM Install**, then **Restart**. The package includes the compiled client and server. There is no need to run a build on the host. [Namecheap deployment guide](https://www.namecheap.com/support/knowledgebase/article/10853/27/how-to-host-a-nodejs-app-on-shared-hosting-cpanel/)
4. Check **Namecheap SSL** in cPanel. Wait for a valid certificate before enabling HTTPS redirects or sharing the URL. See the [included certificate terms](https://www.namecheap.com/support/knowledgebase/article.aspx/9927/2218/1year-free-cpanel-standard-ssl-certificate-offer/).
5. Check [health](https://marketatlas.site/healthz) for `{"ready":true}`, confirm [provider status](https://marketatlas.site/api/status) shows `demo: false`, then test [a market deep link](https://marketatlas.site/?market=jpn). Check actual quote dates and coverage and review display permissions for data feeds before public use.

The cPanel package refreshes the market list through HTTP snapshots every 20 seconds after the previous request completes. Shared hosts may put idle apps to sleep. Historical observations are collected only while the server is active. Use one process per database, keep the writable database at `server/data/markets.sqlite` outside the web root and back it up before updates. If the host cannot keep up with traffic or uninterrupted polling is essential, use an always-on Node service with persistent storage.

## Build a fresh ZIP

Use Node 24, npm and Python 3.10 or newer. From the repository root run the commands below. Use `py` in place of `python3` on Windows. Set `PUBLIC_ORIGIN` to the verified HTTPS origin before building if it differs from the default `https://marketatlas.site` and update the packaging check for that domain.

```sh
npm ci
npm test
npm run build
python3 scripts/package-cpanel.py
```

Only the server runtime dependencies are installed by cPanel. The ZIP excludes API keys, local databases, tests, workspace dependencies and local environment files. It uses the existing built-in SQLite fallback in Node. Rebuild from a clean checkout for each release. Keep a copy of the previous ZIP to allow a rollback. Do not replace the database during deployment.

## Submit for indexing

Once HTTPS works, add `marketatlas.site` as a domain property in [Google Search Console](https://search.google.com/search-console/). Copy the Google verification TXT record into **cPanel → Domains → Zone Editor → Manage → Add Record**. Preserve all other TXT and mail records. [Namecheap DNS guide](https://www.namecheap.com/support/knowledgebase/article.aspx/9256/29/how-to-edit-dns-zone-in-cpanel/)

After verification, check [robots.txt](https://marketatlas.site/robots.txt) and submit [the sitemap](https://marketatlas.site/sitemap.xml) in Search Console. Check the home page with URL Inspection. [Google sitemap guide](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap)

## Optional Render preview

The optional [Render Blueprint](../render.yaml) creates a free Docker preview with automatic deployments disabled. It uses the assigned Render URL without connecting the custom domain. Preview pages send an X-Robots-Tag header requesting exclusion from search. The [free plan](https://render.com/docs/free) pauses when idle and can lose SQLite history on restart. This preview is independent of the Namecheap deployment.
