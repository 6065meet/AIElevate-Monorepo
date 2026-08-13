# athenahealth-sandbox

Tooling for working against the **athenahealth preview/sandbox** API:

- **`get_token.sh`** — OAuth2 client-credentials token helper (env-var + file
  caching).
- **`master_schema/`** — end-to-end demo that builds a `master_schema` record
  from live sandbox data (FHIR clinical + REST billing) and validates it against
  the real `master_schema.json`.

Companion to the [athenaOne FHIR + REST coverage analysis](https://ailevate.atlassian.net/wiki/spaces/eng/pages/1100775426).

## Credentials

Create a `.env` in the repo root with the sandbox app credentials:

```bash
CLIENT_ID=...
SECRET=...
```

> **Grab `CLIENT_ID` and `SECRET` from Keeper** (the shared vault) — search for
> the athenahealth sandbox / "Ailevate Revenue Recovery – preview" app record.
> Do **not** commit `.env`; it is git-ignored.

## get_token.sh

Fetches a 2-legged OAuth access token from the preview token endpoint and prints
just the token (composes into `$(...)`). Tokens are cached until shortly before
expiry, so repeated calls don't re-hit the rate-limited token endpoint.

```bash
TOKEN=$(./get_token.sh)
curl -H "Authorization: Bearer $TOKEN" \
  "https://api.preview.platform.athenahealth.com/v1/195900/ping"

eval "$(./get_token.sh --export)"     # set ATHENA_ACCESS_TOKEN in your shell
./get_token.sh "system/Patient.read"  # request a specific scope
./get_token.sh --force                # bypass caches
./get_token.sh --help
```

Defaults to the preview sandbox + `athena/service/Athenanet.MDP.*` scope.
Override with `ATHENA_TOKEN_URL` / `ATHENA_SCOPE` (e.g. point at production).

## master_schema demo

`master_schema/` demonstrates, end-to-end, how to assemble a **`master_schema`**
record (the 114-field / 21-entity claim+clinical schema in
`platform/library-schemas-common/master_schema/master_schema.json`) from live
sandbox data and validate it against the real schema. It makes concrete the
two-surface integration described in the coverage analysis:

| Surface | Used for | Auth scope |
|---|---|---|
| **athenaOne FHIR R4** (`/fhir/r4`) | clinical context: `Patient`, `Condition`, `Encounter` (Coverage too, when available) | `system/<Resource>.read` |
| **athenahealth REST API** (`/v1/195900`) | billing: claim header, procedures, claim transactions, provider, insurances, department | `athena/service/Athenanet.MDP.*` |

### Prerequisites

- `.env` with `CLIENT_ID` and `SECRET` (see [Credentials](#credentials) — from Keeper).
- Python 3 with `jsonschema` installed (`pip install jsonschema`).
- **`MASTER_SCHEMA` env var** pointing at your platform checkout's
  `master_schema.json` (required — there is no default, since everyone's
  checkout location differs):

  ```bash
  export MASTER_SCHEMA=/path/to/platform/library-schemas-common/master_schema/master_schema.json
  ```

### Run

```bash
./master_schema/run.sh            # patient 1, first claim found
./master_schema/run.sh 1 6033     # specific patient + claim
```

Optional env overrides: `ATHENA_HOST`, `ATHENA_PRACTICE_ID` (default to the
preview sandbox), and the token-helper's `ATHENA_*` vars.

Or run the two stages directly (from the `master_schema/` directory):

```bash
cd master_schema
python3 fetch_sandbox_data.py --patient 1      # -> out/raw_sandbox_bundle.json
python3 build_master_schema_record.py          # -> out/sample_master_schema_record.json (+ validation)
```

### What it does

1. **`master_schema/fetch_sandbox_data.py` (extract).** Gets a REST token and a
   FHIR token, pulls the raw athenahealth objects for one patient/claim, writes
   `master_schema/out/raw_sandbox_bundle.json`.
2. **`master_schema/build_master_schema_record.py` (transform + validate).** Maps
   the raw bundle into a `master_schema` record, validates it against the real
   `master_schema.json` (resolving all `entities/*.json` `$ref`s locally), writes
   `master_schema/out/sample_master_schema_record.json`, and prints a coverage
   report.

The build stage prints `✅ VALID against master_schema.json` on success.

### Field mapping (athenahealth → master_schema)

| master_schema path | athenahealth source |
|---|---|
| `claim_id`, `claim.claimIdNumber`, `claim.loop2300.claimIdentifier` | REST claim `claimid` |
| `trans_id`, `serviceLines[].submission.referenceId` | REST procedure `transactionid` |
| `encounter_id` | REST claim `appointmentid` |
| `org_id` | practice id (`195900`) |
| `status`, `serviceLines[].remittance.status` | REST `primaryinsurancepayer.status` |
| `claim.totalClaimChargeAmount`, `loop2300.claimAmount` | Σ REST procedure `chargeamount` |
| `claim.patientResponsibilityAmount` | REST `patientpayer.balance` |
| `claim.createTimestamp` / `modifyTimestamp` | REST `claimcreateddate` / `lastmodified` |
| `claim.loop2000b.patient.*` | **FHIR** `Patient` (name, birthDate, gender, address) |
| `claim.loop2000b.payer.*` | REST `patients/{id}/insurances` (payer name/id/address) |
| `claim.loop2000b.subscriber.*` | REST insurances (policy/group, responsibility) |
| `claim.loop2300.primaryDiagnosisCode` / `diagnosisCodes[]` | REST claim `diagnoses[].diagnosisrawcode` |
| `claim.loop2300.placeOfService` | REST `department.placeofservicetypeid` |
| `claim.loop2300.renderingProvider.*` | REST `providers/{renderingproviderid}` |
| `claim.loop2300.serviceFacility.*` | REST `department` (name/address) |
| `claim.serviceLines[].submission.*` | REST claim `procedures[]` (code, desc, amount, date) + `claimtransactions` (units) |
| `claim.serviceLines[].remittance.paidAmount` | REST `claimtransactions[].payments` |
| `clinical.historical.dap[]` | **FHIR** `Condition` (code, description, recordedDate) |
| `misc.patient_encounter[]` | **FHIR** `Encounter` (id, period start/end) |
| `misc.loop2000s` | REST `department.name` (billing provider) |

> **Note on clinical context:** `clinical.historical.*` and
> `misc.patient_encounter` are **patient-historical**, not scoped to the one
> claim — this matches the schema's own `x-collection` queries (person-level
> history up to the encounter timestamp). So the FHIR conditions/encounters in
> the record are the patient's history, not only claim 6033's encounter.

### Denial fields — present but empty by design

These have a defined home in the record, but the **preview practice `195900`
contains no adjudicated/denied claims** (verified: ~260 claims, all `CHARGE`
transactions, workflow-only statuses — see the Confluence analysis). So they map
to empty arrays here, and would populate on a practice with posted denials:

| master_schema path | athenahealth source (when adjudicated data exists) |
|---|---|
| `serviceLines[].remittance.carcs[]` | adjustment `customtransactioncode` on `claimtransactions` (→ mapped to CARC) |
| `serviceLines[].remittance.rarcs[]` | claim notes / payer status remark text (→ mapped to RARC) |
| `serviceLines[].remittance.allowedAmount` | adjudicated allowed amount (`claimtransactions`) |
| `misc.adjustments[]` | `claimtransactions` of type `ADJUSTMENT` |
| `misc.denied_claims[]` | claims in a denied status + the Claim Changed Subscription feed |

### Known limitations / follow-ups

- **No denial data in the sandbox.** The denial side of the mapping is
  unexercised — re-run against a practice with posted denials (ideally
  Redeemer's athenaOne sandbox) to validate CARC/RARC/remittance population.
- **FHIR `Coverage` 500s** in `195900`, so payer/subscriber are sourced from the
  REST insurances endpoint (a valid alternative per the analysis). Revisit if
  Coverage becomes available.
- **`renderingProvider.providerId`** must be a 10-digit NPI; the demo provider
  has none, so the field is omitted. Real practices expose an NPI.
- **`subscriber.policyGroupNumber`** mapping is approximate (demo insurances lack
  a clean group number) — refine against real insurance-package fields.
- Clinical sections `hopi`, `orders`, `physical_exam_history`, and
  `clinical_notes` are left empty here; they map from FHIR
  `Encounter` HPI sections, `ServiceRequest`/`MedicationRequest`, `Observation`,
  and `DocumentReference` respectively.

All data is from athenahealth **preview practice 195900** — the only sandbox the
self-serve Developer Console app can reach.
