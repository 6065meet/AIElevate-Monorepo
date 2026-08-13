# library_ai_x12

X12 healthcare EDI parsing and generation for the Ailevate platform, isolated
here so the logic is reusable across services (denial pipeline, gateways, tools).

Organized by transaction set, each with `parse` (EDI → dicts) and, in future,
`build` (dicts → EDI) subpackages:

```
library_ai_x12/
  common/           shared helpers (safe_float, ...)
  x835/             835 — Health Care Claim Payment / Remittance Advice
    parse/          parse_835(text) -> [transaction, ...]
  x837/             837 — Health Care Claim (planned: parse + build)
```

Directories use the `x835` / `x837` convention (a Python identifier cannot start
with a digit), matching the existing `x837.py` reconstructor in the platform.

## Usage

```python
from library_ai_x12 import parse_835          # convenience
# or: from library_ai_x12.x835.parse import parse_835

transactions = parse_835(raw_835_text)
for txn in transactions:
    for claim in txn["claims"]:
        print(claim["claimId"], claim["status"])   # status from CLP02 (== "4" -> denial)
        for line in claim["serviceLines"]:
            r = line["remittance"]
            print(r["carcs"], r["rarcs"], r["allowedAmount"], r["paidAmount"])
```

`parse_835` does **faithful extraction only**: it reports claim-level denial from
`CLP02` (authoritative) and a neutral `zeroPaid` fact per line, but makes **no
line-level denial judgment** — that requires the CARC reason-code taxonomy and
belongs to the downstream normalization layer (a `$0`-paid line can be a denial
*or* a fully adjudicated deductible/write-off). CARC/RARC descriptions are left
`None` for the same reason.

## Pydantic output (optional)

The core parser is dependency-free and returns plain dicts. Install the
`pydantic` extra to also emit [master_schema](../library_ai_pydantic_model_generator/pydantic_generated_models/master_schema.py)
pydantic models — either the full `MasterSchema` (one per claim) or the
individual entities:

```
pip install "library-ai-x12[pydantic]"   # or: poetry install --extras pydantic
```

```python
from library_ai_x12.x835.parse.models import (
    parse_835_to_master_schemas,   # -> list[MasterSchema] (one per claim)
    parse_835_to_claims,           # -> list[Claim]
    to_master_schema, to_claim, to_service_line,
    to_service_line_remittance, to_carc, to_rarc,   # entity converters
)

schemas = parse_835_to_master_schemas(raw_835_text)
schemas[0].model_dump(by_alias=True)   # camelCase master_schema JSON
```

The mapping populates only what an 835 authoritatively carries: claim
identity/amounts, claim-level status (`CLP02`) and adjustments (`misc.adjustments`),
line `remittance` (allowed/paid, `CARC`s, `RARC`s), and the SVC-echoed line
identifiers on `submission` (procedure code, reference id, service date).
Clinical data, full 837 submission, and line-level denial classification are left
unset for downstream layers. Importing `parse_835` does **not** pull pydantic;
only `x835.parse.models` does.

## X12 references

- 835 Remittance Advice — TR3 implementation guide 005010X221A1
- Code systems (https://x12.org/codes): CARC = external code source 139,
  RARC = 411, claim status category = 507. CARC/RARC live only in the 835
  (`CAS` → CARC, `LQ` → RARC, `CLP` → claim status/amounts).

## Tests

```
poetry install
poetry run pytest
```

Fixtures under `tests/x835/fixtures/` are grounded on real published payer 835s;
see `FIXTURES.md` there for provenance and the known gap (revalidate against a
real athenahealth 835 when that feed is available).
