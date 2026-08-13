# Denial-code items backfill (AI-14413)

`backfill_denial_code_items.py` recomputes the canonical `denial_code_items`
field on **existing** claim-family documents, **without re-running the AI
pipeline**. It reuses the exact ingest aggregation
(`_build_denial_code_items` / `_merge_denial_code_items` from
`app/managers/claims.py`), so backfilled data is identical to newly-ingested
data by construction.

## What deploy already does (and doesn't)

PR #4355 changes the `denial_code_items` ES mapping from `nested` to `object`.
On deploy, `service-ai-data`'s `ReindexManager` (run from `startup_manager`)
**automatically**:

1. detects the mapping change, and
2. reindexes each affected index (`claims`, `claim_services`,
   `claim_encounters`) into a fresh object-mapped index and swaps the alias.

That reindex is a **plain copy** (`hydration_script=None`) — it does **not**
recompute values. So after deploy:

- **New** claims (processed after deploy) → correct `denial_code_items`.
- **Existing** claims → live in the new object mapping but carry **stale**
  denial-code values (or none).

This script fills exactly that gap: the cheap, deterministic value recompute for
existing documents.

## Prerequisites / ordering

- Run **after** the deploy that migrates the mappings (the indices must already
  be object-mapped — the `ReindexManager` handles that on startup).
- Needs direct Elasticsearch access (a migration-window/ops connection). If only
  the data gateway is reachable, swap the `AsyncElasticsearch` calls for
  `DataServiceClient.search_docs` + `bulk_update_documents` — same three
  transforms.
- The `AsyncElasticsearch` transport needs `aiohttp`, which the service itself
  does not depend on (it uses the gateway client). Install it before running:
  `poetry run pip install aiohttp`.
- Idempotent: safe to re-run. Claims are processed first because the encounter
  union reads the (now-backfilled) claims — and the script refreshes the claims
  index between the claims phase and the encounter phase so the union never reads
  stale/unrefreshed claim values (matters most on small/fast runs like a single
  org). The auto-on-deploy manager gets this for free via
  `bulk_update_documents(refresh=True)`.

## Run

```bash
cd service-ai-claim
poetry install

# Validate over the whole corpus without writing anything:
poetry run python scripts/backfill_denial_code_items.py --es-url "$ES_URL" --dry-run

# Apply:
poetry run python scripts/backfill_denial_code_items.py --es-url "$ES_URL"
```

Index names default to `claims` / `claim_services` / `claim_encounters` and can
be overridden with `--claims`, `--claim-services`, `--claim-encounters`.

### Validate against one organization first (recommended before a full run)

`--organization-id` scopes all three phases to a single org (every claim-family
index carries `organization_id`), so you can rehearse the backfill against a
known org on a real environment — dry-run for counts, then apply and eyeball the
results in the UI — without touching anyone else's data:

```bash
# How many of this org's docs would change (writes nothing):
poetry run python scripts/backfill_denial_code_items.py \
  --es-url "$ES_URL" --organization-id "<org-id>" --dry-run

# Apply just this org, then verify denial codes in Claim Flow:
poetry run python scripts/backfill_denial_code_items.py \
  --es-url "$ES_URL" --organization-id "<org-id>"
```

## History: the AI-14413 auto-backfill (removed)

`app/managers/denial_code_backfill.py` (`DenialCodeBackfillManager`) used to run
this sweep automatically on deploy and recorded completion in a dedicated
`denial_code_backfill_state` index. **That module has been deleted** — it
completed in every environment, and its marker index caused **AI-14706**:
Elasticsearch auto-created `denial_code_backfill_state` on first write, and
because no mapping file existed for it, `service-ai-data`'s `StartupManager`
never provisioned it as `main_denial_code_backfill_state` with a bare alias like
every other index. It therefore showed up in `_cat/indices` unprefixed, which the
QA index-naming assertion flags.

⚠️ **Ops follow-up:** drop the leftover `denial_code_backfill_state` index in each
environment. Nothing reads or writes it any more.

The lesson carried forward: a one-time migration should not need a state index.

## Automatic on deploy (no flag, env var, or manual restart)

`app/managers/per_service_denial_code_backfill.py`
(`PerServiceDenialCodeBackfillManager.run_once_after_reindex`, **AI-14933**) is
kicked off as a fire-and-forget task from the service-ai-claim startup lifespan.
It adds the per-service `claim.services[].denial_code_items` that the claim-scoped
services endpoint reads, and:

1. **Waits for the reindex to go live** — polls the `claims` mapping until it
   declares `services.denial_code_items`. `ReindexManager` swaps the alias only
   after the data copy, and the swap is atomic, so there is no early-run race.
2. **Sweeps only what still needs the field** — claims that have claim-level
   `denial_code_items` but no service line carrying the breakdown. Because the
   claim-level field is the union of the per-service ones, that set drains to
   empty and stays empty, so **no completion marker and no state index are
   needed**; a later startup costs one query.
3. Reuses the exact `_build_denial_code_items` this script imports —
   deterministic, no LLM, and cannot diverge from newly-ingested values.

It never blocks startup/readiness and swallows errors (a later restart retries).

**To remove later** (once data is stable): delete the marked `TEMPORARY (AI-14933)`
block in `app/main.py` and delete
`app/managers/per_service_denial_code_backfill.py`. Nothing else to clean up.
This standalone script stays for out-of-band / manual ops runs.

### Why not the built-in reprocessing path

`release-plat-ai-7442-reset-claim-processing` makes `ReindexManager` reset
`claim_processing` status so the executor sweep re-runs claims through the real
pipeline — which *does* recompute derived fields. It was rejected here because:

- **It cannot see a nested field.** `reindex_manager.py` extracts added fields with
  `re.search(r"root\['properties'\]\['([^']+)'\]")`, keeping only the first path
  segment. A nested addition reports as `services`, and the drift query then looks
  for claims missing `services` — matching ~zero documents, so nothing reprocesses.
- It is flag-gated and off by default, environment-wide with no org scoping, and
  forces a **full LLM reprocess** — far more than a deterministic derived field
  warrants.

The plain reindex is no help either: it is `hydration_script=None`, a straight copy
that recomputes nothing.
