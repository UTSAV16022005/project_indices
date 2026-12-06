# Contributing

Use Node.js 22.16 or newer. Install dependencies with `npm ci` and run `npm run demo` for a reproducible dashboard. Use a topic branch and keep each conventional commit focused on one change.

Run `npm test` and `npm run build` before opening a pull request. For browser changes, install Chromium with `npx playwright install chromium` and run `npm run test:e2e`. Include reproduction steps and screenshots for visible changes.

Cite an exchange calendar or bulletin when changing trading sessions. Record its validity range and cover its boundaries with a test. Preserve existing market IDs and verify symbol, exchange, currency and observation date when changing a feed. Use redacted fixtures in reports. Keep credentials, databases, build output and dependencies out of Git.

The application uses the [MIT license](LICENSE). Flag assets retain their [own license](client/public/flags/LICENSE). Provider agreements govern market-data use.
