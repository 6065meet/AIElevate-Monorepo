# Localstack Agent Notes

## Scope

These instructions apply to the `resource-cx/localstack` package only.

This package generates and starts a PM2 ecosystem for local development across CX services, AI services, and supporting infra such as Redis, Elasticsearch, and LocalAKV.

## Architecture

The main flow is:

1. CLI args are parsed in `src/libs/helpers/ArgumentsHelper.ts`
2. preset config is loaded from `src/presets/*.ts` by `src/libs/helpers/PresetLoader.ts`
3. runtime restrictions are validated in `src/libs/customerConfiguration.ts`
4. environment variables are assembled in `src/libs/envVars/*.ts`
5. PM2 app definitions are built in `src/libs/startOptionsBuilder/*.ts`
6. the generated ecosystem is written to `dist/ecosystem.config.js` by `src/libs/pm2EcosystemBuilder.ts`
7. startup orchestration is handled by `src/start-stack.ts`

Keep that layering intact. Avoid mixing CLI parsing, preset loading, env var generation, and PM2 app construction in one place.
CLI entry files should execute their `main()` directly. Put testable pure
helpers in `src/utils/` instead of guarding entry files for import-time tests.

## Presets

Presets are the source of truth for which services run locally, which are port-forwarded, and which infra components are enabled.
Only loadable preset files belong directly under `src/presets`; shared preset
builders and catalogs belong under `src/presets/helpers` so CLI preset listing
does not expose them.
Each preset must keep `whenToUse` and `description` accurate because that help
is displayed during normal stack startup and when required CLI args are missing.
When changing preset behavior, update the help text and verify the rendered
table remains readable.

- `default`: most services local, some infra port-forwarded
- `cx`: CX services local, AI gateway port-forwarded
- `ai`: AI-focused stack
- `custom-*`: targeted local workflows

When changing behavior, decide first whether it belongs in:

- a preset
- a shared env var builder
- a start options builder
- a kube helper

Do not bake preset-specific behavior deep into generic builders unless there is no smaller boundary available.

## Customer Mode

`--customer` is supported, but non-`ailevate` mode is intentionally constrained.

Current supported rule:

- `customer=ailevate`: all normal presets and environments are allowed
- `customer!=ailevate`: only `--preset cx --env prod` is allowed

That validation lives in `src/libs/customerConfiguration.ts`.

### Hybrid CX behavior

For non-`ailevate` customers in `cx/prod` mode:

- port-forwards still target `<customer>-prod-platform`
- CX-only shared values are fetched from `ailevate-dev-platform`

This is intentionally narrow and not a general multi-customer secret system.

The dev fallback currently applies only to:

- `SEND_GRID_API_KEY`
- `LAUNCHDARKLY_SDK_KEY`
- `VITE_AG_GRID_LICENSE_KEY`

This behavior is wired in `src/libs/startOptions.ts` via `createKubeAccessor()` and consumed by `src/libs/helpers/KubeClusterHelper.ts`.

If you expand this behavior, keep the rule explicit and documented. Do not silently generalize it.

## Secret Fetching Rules

Localstack should fetch remote values only when needed by services that are actually started.

Expected behavior:

- disabled services should not trigger kube or Azure reads
- `kubePortForward` services should not fetch secrets unless they truly need them
- local services should prefer explicit preset `envVars` overrides before falling back to kube/Azure

When adding a new env var builder:

1. branch on `enabled` first
2. only perform remote reads inside the `local` branch if the value is still required
3. prefer targeted kube getters over broad secret bundle fetches

Avoid reintroducing eager startup fetches.

## Kube Helper

`src/libs/helpers/KubeClusterHelper.ts` is the boundary for:

- kube context naming
- `kubectl` reads
- Azure CLI reads
- AKV secret listing
- hybrid CX secret fallback

Keep it focused on remote access concerns. Do not move business logic or preset logic into this helper.

If you add new public getters there, document them with short comments. This file is a core maintenance hotspot.

## Coding Style

Infer and preserve the existing style:

- TypeScript with `zod` for schemas and validation
- `ts-pattern` for branching on preset shapes
- single quotes
- no semicolons
- no trailing commas
- spaces for indentation
- explicit small helper functions over large inline conditionals

Comments should be short and useful. Add them for non-obvious behavior, especially around customer mode, secret sourcing, startup orchestration, and replica logic.

Prefer:

- narrow helpers
- explicit names
- compositional changes
- preserving current file responsibilities

Avoid:

- broad refactors unrelated to the requested behavior
- hidden fallback logic
- repo-wide string replacement for customer logic
- coupling preset semantics to low-level command helpers

## Testing Conventions

Tests live in `tests/*.test.ts`.

Follow the current patterns:

- `arguments-helper.test.ts` for CLI parsing
- `env-vars.test.ts` for env var composition
- `builders.test.ts` for PM2 app generation
- focused tests for customer restrictions and kube helper behavior

When changing startup rules or customer behavior, add or update tests for:

- allowed and rejected argument combinations
- which secrets are fetched and which are skipped
- context naming
- preset-specific behavior

## Verification

Run these after meaningful changes:

```bash
npm test
npm run check:code
npm run lint:code
```

Useful runtime commands:

```bash
npm run stack:build -- --preset <preset> --env <env>
npm run stack:build:start -- --preset <preset> --env <env>
npm run stack:status
npm run stack:status -- --only <app1,app2>
npm run stack:stop -- --only <app1,app2>
```

When working through the root monorepo wrappers, `make stack-*` targets in `/home/alexis/workspace/ailevate/platform-4/Makefile` also pass through `PRESET`, `ENV`, and `CUSTOMER`.

## Editing Guidance

Before changing startup behavior, identify whether the change belongs in:

- `README.md` for user-facing behavior
- `AGENTS.md` for repo-specific engineering guidance
- tests for regression coverage

If you change:

- customer restrictions
- hybrid secret sourcing
- preset semantics
- required external tooling

update both `README.md` and tests in the same change.

If an LLM changes localstack behavior, architecture, conventions, or supported workflows, it should update this `AGENTS.md` in the same change when the documented guidance is no longer accurate.

Selected-service stops (`stack:stop -- --only ...` and `make stack-stop-only`)
must retain the local Elasticsearch Docker volume and validate selected app
names against the generated ecosystem config before deleting PM2 apps.

That validation is best-effort on purpose. `stack:start:only` runs the stop step
before it refreshes `dist/ecosystem.config.js`, so a stop that hard-fails on a
missing ecosystem config would break the first-run startup path and would also
make it impossible to clean up PM2 apps after `dist/` is removed. When the
config is absent, warn and stop the requested apps anyway.
