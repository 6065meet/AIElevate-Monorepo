---
applyTo: "**/*.ts"
---

# Copilot Instructions

## Goal
Maintain a small, reusable Prometheus metrics toolkit for Node.js/Express services.

## Structure
- Keep feature entrypoints in `src/metrics/`.
- Keep reusable low-level builders in `src/lib/`.
- Keep pure utility helpers in `src/helpers/`.
- Keep Express middlewares in `src/middlewares/`.
- Keep `src/index.ts` as a thin public export surface.

## Metrics conventions
- Prefer low-cardinality labels by default.
- For HTTP metrics, keep labels limited to `method`, `status`, and normalized route.
- Any new labels should be explicitly justified in code review.

## Code style
- Add JSDoc comments for every new function.
- Keep functions focused and composable.
- Avoid behavior changes when doing structural refactors.

## Validation
- Run `npm run check:code` and `npm test` after changes.
- Keep linting clean with `npm run lint:code:ci`.
