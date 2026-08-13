---
name: verify
description: Build/launch/drive recipe for verifying webapp changes end-to-end against the fake-mode dev stack with Playwright.
---

# Verify webapp changes (fake mode + Playwright)

## Launch

From `service-ux-client-webapp/` (Node ≥ 20.19 — run `nvm use default` first;
a stray Node 20.18 breaks tooling):

```bash
node fake/scenarios-cli.mjs switch full-production   # or another fake/scenarios/*.json
FAKE_API_PORT=3131 node fake/api.mjs &               # fake API
FAKE_API_PORT=3131 npx vite --mode=fake --port 5175 --strictPort &   # app
curl -s http://127.0.0.1:3131/organizations/ehr-vendors   # readiness probe
```

Fake mode auto-authenticates — `page.goto('/route')` works directly, no login.

## Drive

`@playwright/test` is a devDependency and chromium is already installed
(`~/Library/Caches/ms-playwright`). From a standalone script outside the
package, resolve it via `createRequire('<webapp>/package.json')`.

```js
const { chromium } = require('@playwright/test')
const page = await (await chromium.launch()).newPage()
await page.goto('http://127.0.0.1:5175/ehr-connection/2', { waitUntil: 'networkidle' })
```

## Gotchas

- Grid rows: `.ag-center-cols-container .ag-row`; AG Grid cell DOM order is
  virtualized — don't rely on `[col-id=...]` selectors; read row innerText.
- The grid search box is `getByRole('searchbox')`; client-side search
  recomputes synchronously (no debounce wait needed beyond a short settle).
- Create-org wizard: the Admins field opens a search panel — type an email,
  then click "Create new admin: …" to satisfy the required field before Next.
- Feature flags come from the active scenario JSON (`featureFlags` key) and
  `fake/api.mjs` defaults — switch or edit scenarios to toggle FF-gated UI.

## Worth driving

- `/ehr-connection/2`: grid search/filters, create-org drawer (vendor
  dropdown is FF-gated), edit drawer sections.
