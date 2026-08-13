---
title: Contributing — Claim Analysis Pipeline version_sprint5
date_created: 2026-02-17
last_updated: 2026-02-17
---

# Contributing to claim_analysis version_sprint5

## Golden rule
This workspace is a Platform handoff surface. Platform should be able to integrate based on docs + tests.

## Change triggers (when you MUST update docs/tests)
### If you change output schemas (component or final output)
- Update:
  - component README Quick Reference (I/O contract)
  - pipeline README output example (if final output changes)
  - tests validating the schema and key fields

### If you change ServiceLineRecommender tool calling behaviour
- `tools.py` is the authoritative tool definition and executor; update it first.
- Add/adjust tests covering:
  - `search_policy_text` with and without policy text
  - `check_code_coverage` with known and unknown codes
  - tool iteration cap (max 5) respected
- Update README Policy Verification section if tool signatures or behaviour change.

### If you change clinical extraction order or introduce parallelism
- Document any parallelism added (threading/async strategy, failure isolation).
- Add/adjust tests or harness checks that validate:
  - each clinical component contributes expected keys to working memory.

### If you change debug bundle behavior
- Preserve the contract:
  - includes `final_output.json` and `working_memory.json`
- Update README and add a regression test (or minimal harness assertion).

### If you change CLI flags or env vars
- Update:
  - README Usage section (CLI examples)
  - README Environment Variables table
- Add a smoke test ensuring flags parse and route correctly.

## Implementation standards
- Contract-first:
  - update Pydantic models first
  - then tests
  - then implementation
- Small diffs; avoid repo-wide refactors.
- Dependency injection for external clients.
- No secrets in repo. `.env` is local-only.

## PR checklist (author)
- [ ] Docs updated (README and/or component Quick References as required)
- [ ] Tests updated and passing (unit + any integration/smoke)
- [ ] No silent breaking changes (version/migration notes if needed)
- [ ] Dev fast-path maintained (`--skip-images` or equivalent)
- [ ] Debug bundle contract preserved when enabled
