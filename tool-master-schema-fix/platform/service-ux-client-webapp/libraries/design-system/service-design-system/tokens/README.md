# Design tokens pipeline

Figma is the source of truth for design tokens. Tokens are managed in the
[Tokens Studio](https://tokens.studio) Figma plugin and synced into this
repo as JSON; CSS is **generated** from that JSON — never hand-edited.

```
Figma (Tokens Studio plugin)
        │  push (GitHub sync → PR)
        ▼
tokens/figma/tokens.json          ← canonical token source (committed)
        │  npm run tokens:build   (Style Dictionary + sd-transforms)
        ▼
src/tokens/generated/*.css        ← build artifact (committed, do not hand-edit)
```

## Directory layout

| Path | What it is |
|---|---|
| `tokens/figma/tokens.json` | Tokens Studio export (single-file sync). Pushed from the plugin, or dropped here manually during migration. |
| `tokens/style-dictionary.config.mjs` | Shared Style Dictionary platform/format settings. |
| `tokens/reports/` | Output of `npm run tokens:diff` — code-vs-Figma discrepancy reports. |
| `../scripts/build-tokens.mjs` | Build entry point (`npm run tokens:build`). |
| `../scripts/token-diff.ts` | Diff tool (`npm run tokens:diff`). |

## Commands

- `npm run tokens:build` — compile `tokens/figma/tokens.json` into CSS custom
  properties under `src/tokens/generated/`. Fails with instructions if the
  JSON is missing.
- `npm run tokens:diff` — compare the token values currently hard-coded in
  `src/tailwind.css` against the Figma export and write a bucketed report to
  `tokens/reports/`. Uses `tokens/figma/tokens.json` when present; falls back
  to the designer's markdown reference (`design-system-tokens-*.md` at the
  repo root) and marks the report as provisional.

## Migration status (AI-14916)

The generated CSS is **not yet imported** by `src/tailwind.css` — the legacy
hand-exported variables there are still what ships. The migration plan:

1. Land `tokens/figma/tokens.json` via Tokens Studio GitHub sync.
2. Review the `tokens:diff` report with design; resolve drift and code-only
   tokens (either adopt in Figma or record in an overrides file with a reason).
3. Wire `src/tokens/generated/*.css` into `src/tailwind.css` behind an alias
   layer mapping the legacy `--tokens-*` names onto the new variables.
4. Migrate component call sites, then delete the alias layer and the legacy
   export block.

## Tokens Studio GitHub sync

Step-by-step setup (GitHub PAT, plugin configuration, push/pull workflow,
and what to do if you lack a full Figma seat) lives in
[SYNC_SETUP.md](./SYNC_SETUP.md).
