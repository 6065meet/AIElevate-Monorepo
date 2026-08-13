---
applyTo: "service-ux-*/**,resource-cx/**,library-nodejs-common/**"
---

# TypeScript Service Standards

## Development Workflow

1. **Make changes** to code
2. **Type check** (fast): `npm run check:code` (runs `tsc --noEmit`)
3. **Run tests**: `npm test` or `npm run test:coverage`
4. **Lint before committing**: Format and lint in one step:
   - Format + lint: `npm run format:code && npm run lint:code`
   - Or use precommit: `npm run precommit` (checks types, formats, lints, tests)
5. **Create PR**: Use `.github/PULL_REQUEST_TEMPLATE.md` (auto-populated by GitHub)

## Tools (configured in `biome.json` / `tsconfig.json`)

- **npm** — Use `npm ci` for installs; shared libs via `file:` protocol (e.g., `"file:../library-nodejs-common/library-common-resources"`)
- **Biome** — Unified linter/formatter (replaces ESLint + Prettier)
  - Style: single quotes, no semicolons, arrow parens "asNeeded"
- **TypeScript** — Strict mode enabled
- **Jest** (services) / **Vitest** (libraries) — Testing (target >80% coverage)

## Express Service Patterns

- Entry: `src/index.ts` with Express app initialization
- Routes: `src/routes/{domain}.ts` with `express.Router()`
- Middleware: Auth, logging, error handlers in `src/middleware/`
- Config: `.env` files with `dotenv` or native Node.js env support

## Required Library Usage

```typescript
import { ... } from '@ailevate/library-common-resources'
```

For metrics, schemas, and shared utilities.

## Scripts (standardized in `package.json`)

- `npm run dev` — Development server (hot reload)
- `npm run check:code` — TypeScript type checking
- `npm run format:code` — Biome formatting
- `npm run lint:code` — Biome linting (with `--fix`)
- `npm test` — Run tests (or `make cx-test` from root)

## Testing

- Files: `*.test.ts` or `*.spec.ts` in `tests/` or co-located
- API tests: Use `supertest` for Express endpoints
- Mocking: Use Jest/Vitest built-in mocks for external dependencies
- Run: `npm test` or `make cx-test`

## React Services (`service-ux-client-webapp`)

- Vite-based React app with TanStack Router
- Component tests with Vitest + Testing Library
- UI library: Design system in `library-nodejs-common/design-system/`
- Service-specific instructions: see all `.md` files in `service-ux-client-webapp/.github/`
- Translations: edit `public/locales/en/translation.json` only
- Do not manually edit generated translation files (`src/translations/en.ts`, `src/translations/translationInterpolations.ts`)
- After translation changes run `npm run build:translations`
