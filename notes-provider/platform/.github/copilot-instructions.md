# MaaS Platform Monorepo

## Structure

This is a **Model-as-a-Service platform** with 40+ packages:

- `service-ai-*` — Python (FastAPI) AI/ML microservices
- `service-ux-*` — TypeScript (Express/React) user-facing services
- `service-sre-*` — Reliability services (Python/TypeScript)
- `library-python-common/library_ai_*` — Shared Python libraries
- `library-nodejs-common/` — Shared TypeScript libraries (scoped `@ailevate/library-*`)
- `library-schemas-common/` — JSON schemas for cross-service contracts (generate with `make cx-generate-column-ids`, `make ai-generate-es-mapping`)
- `resource-*/` — Infrastructure, deployment, and QA automation resources

## Service Conventions

**All services must expose:** `/health`, `/metrics`, `/docs`

**Python (FastAPI):**
- Entry: `app/main.py`, routes: `app/api/v1/endpoints/`
- Use `library_ai_logging`, `library_ai_tracing` for observability
- Local libs: Poetry path dependencies with `develop = true`

**TypeScript (Express/React):**
- Entry: `src/index.ts` or `src/server.ts`, routes: `src/routes/`
- Use `@ailevate/library-common-resources` for shared utilities
- Local libs: `file:` protocol in `package.json`

## Data & Infrastructure

- **Elasticsearch** is primary datastore; access via `service-ai-data` (never direct queries)

## Service Communication

- External clients → `service-ai-gateway` → backend services
- Inter-service calls routed through gateway for auth/observability
- Use structured logging (JSON) and OpenTelemetry tracing throughout

## Pull Request
**Use `.github/PULL_REQUEST_TEMPLATE.md` (auto-populated by GitHub)**

**All PR titles must follow this format:**
```
[tag/JIRA-KEY] Summary of changes
```

**Tags:**
- `feat` — New feature (requires Jira key)
- `fix` — Bug fix (requires Jira key)
- `chore` — Maintenance/tooling changes (Jira key optional)
- `test` — Test additions/modifications (Jira key optional)
- `refactor` — Code refactoring (Jira key optional)
- `revert` — Reverting previous changes (Jira key optional)

**Breaking Change Flag** (optional): Add `!` after tag if this is a breaking change
   - Example: `[feat!/JIRA-123]`

**Jira Key** (conditional): Required for `feat` and `fix` tags
   - Format: `/PROJECT-NUMBER` (e.g., `/AI-123`, `/PLAT-456`)

**Examples:**
✅ `[feat/AI-123] Add claim status tracking API`  
✅ `[fix/PLAT-456] Resolve Elasticsearch connection timeout`  
✅ `[feat!/AI-789] Migrate to new authentication flow` (breaking change)  
✅ `[chore] Update Python dependencies to latest versions`  
✅ `revert "[feat/AI-123] Add claim status tracking API"`

❌ `[feat] Add new feature` (missing required Jira key)  
❌ `[bugfix/AI-123] Fix issue` (invalid tag; use `fix`)  
❌ `Add claim tracking` (missing tag and brackets)
