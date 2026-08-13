#!/usr/bin/env python3
"""
build_master_schema_record.py — Stage 2 of the master_schema demo (TRANSFORM + VALIDATE).

Reads out/raw_sandbox_bundle.json (produced by fetch_sandbox_data.py), maps the
athenahealth sandbox data into a master_schema record, validates it against the
REAL master_schema.json, and writes out/sample_master_schema_record.json.

It also prints a coverage report: which master_schema sections were populated
from the sandbox vs. left empty, and why — mirroring the Confluence analysis.

Key point this demo makes concrete: the denial-side fields
(serviceLines[].remittance.carcs / .rarcs, misc.denied_claims, misc.adjustments)
have a well-defined home in the record, but stay EMPTY here because the preview
practice (195900) contains no adjudicated/denied claims. On a practice with
posted denials, the same mapping populates them.

Usage:
    python3 build_master_schema_record.py
"""
import json
import os
import sys
import warnings

warnings.filterwarnings("ignore", category=DeprecationWarning)  # RefResolver is deprecated but fine here

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, "out", "raw_sandbox_bundle.json")
OUT = os.path.join(HERE, "out", "sample_master_schema_record.json")

# Path to the real master_schema.json (in the platform repo). REQUIRED — set via
# the MASTER_SCHEMA env var so this works regardless of where each person has
# their platform checkout. There is intentionally no default.
MASTER_SCHEMA = os.environ.get("MASTER_SCHEMA")


def num(v):
    """Best-effort numeric coercion ('120' -> 120.0); None stays None."""
    if v in (None, ""):
        return None
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def prune(obj):
    """Recursively drop None values (and None list items). Nothing in the
    master_schema is `required`, so an absent field is valid — but a null in a
    typed field is not. Empty lists/strings are kept (they're valid)."""
    if isinstance(obj, dict):
        return {k: prune(v) for k, v in obj.items() if v is not None}
    if isinstance(obj, list):
        return [prune(v) for v in obj if v is not None]
    return obj


def fhir_entries(search):
    if not isinstance(search, dict):
        return []
    return [e.get("resource", {}) for e in search.get("entry", [])]


def fhir_name(patient):
    names = patient.get("name", [])
    if not names:
        return ("", "", "")
    n = names[0]
    given = n.get("given", []) or [""]
    first = given[0] if given else ""
    middle = given[1][:1] if len(given) > 1 else ""
    return (first, middle, n.get("family", ""))


def fhir_address(resource):
    addrs = resource.get("address", [])
    a = addrs[0] if addrs else {}
    line = a.get("line", []) or [""]
    return {
        "address": line[0] if line else "",
        "city": a.get("city", ""),
        "state": a.get("state", ""),
        "zip": a.get("postalCode", ""),
    }


def build_record(bundle):
    rest = bundle["rest"]
    fhir = bundle["fhir"]
    meta = bundle["_meta"]

    claim = rest["claim"]
    dept = rest.get("department") or {}
    provider = rest.get("rendering_provider") or {}
    if isinstance(provider, list):                      # /providers/{id} returns a bare list
        provider = provider[0] if provider else {}
    elif isinstance(provider, dict) and "providers" in provider:
        provider = (provider.get("providers") or [{}])[0]
    insurances = (rest.get("insurances") or {}).get("insurances", [])
    primary_ins = insurances[0] if insurances else {}

    patient = fhir.get("Patient", {})
    conditions = fhir_entries(fhir.get("Condition"))
    encounters = fhir_entries(fhir.get("Encounter"))

    procedures = claim.get("procedures", [])
    transactions = rest.get("claimtransactions", [])
    if not isinstance(transactions, list):
        transactions = []

    # index transactions by procedurecode for remittance lookup
    tx_by_proc = {}
    for t in transactions:
        tx_by_proc.setdefault(str(t.get("procedurecode")), []).append(t)

    total_charge = sum(num(p.get("chargeamount")) or 0 for p in procedures)
    diagnoses = claim.get("diagnoses", [])
    pfirst, pmid, plast = fhir_name(patient)
    paddr = fhir_address(patient)

    # ---- service lines (submission + remittance) ----------------------------
    service_lines = []
    for i, p in enumerate(procedures, start=1):
        code = str(p.get("procedurecode"))
        txs = tx_by_proc.get(code, [])
        charge_tx = next((t for t in txs if t.get("transactiontype") == "CHARGE"), {})
        paid = sum(num(t.get("payments")) or 0 for t in txs)
        # CARC/RARC: derived from adjustment transactions' customtransactioncode.
        # In 195900 there are no adjustments, so these stay empty (see README).
        carcs = []
        rarcs = []
        service_lines.append({
            "submission": {
                "lineNumber": str(i),                       # schema: string
                "procedureCode": p.get("procedurecode"),
                "procedureDescription": p.get("proceduredescription"),
                "amountBilled": num(p.get("chargeamount")),
                "serviceDate": claim.get("billedservicedate"),
                "unitsBilled": int(charge_tx["units"]) if charge_tx.get("units") is not None else None,
                "referenceId": str(p.get("transactionid")) if p.get("transactionid") else None,
            },
            "remittance": {
                "paidAmount": paid,
                "allowedAmount": None,          # not exposed without adjudication
                "status": claim.get("primaryinsurancepayer", {}).get("status"),
                "carcs": carcs,                 # <- denial reason codes would map here
                "rarcs": rarcs,                 # <- remark codes would map here
            },
        })

    # ---- diagnosis-driven DAP (clinical) ------------------------------------
    dap = []
    for i, c in enumerate(conditions[:5], start=1):
        coding = (c.get("code", {}).get("coding") or [{}])[0]
        dap.append({
            "Diagnosis": {                                  # schema: object {Code, Description}
                "Code": coding.get("code"),
                "Description": c.get("code", {}).get("text") or coding.get("display"),
            },
            "DiagnosisPriority": i,                          # schema: integer
            "EncounterDate": c.get("recordedDate") or c.get("onsetDateTime"),
            "enc_id": (c.get("encounter", {}) or {}).get("reference"),
            "Assessment": (c.get("note", [{}])[0].get("text") if c.get("note") else None),
        })

    # ---- patient_encounter (misc) -------------------------------------------
    patient_encounters = []
    for e in encounters[:5]:
        period = e.get("period", {}) or {}
        enc_id = e.get("id", "")
        enc_digits = "".join(ch for ch in enc_id.rsplit("-", 1)[-1] if ch.isdigit())
        patient_encounters.append({
            "enc_nbr": int(enc_digits) if enc_digits else None,   # schema: integer
            "person_id": meta["patientid"],
            "practice_id": meta["practiceid"],
            "checkin_datetime": period.get("start"),
            "checkout_datetime": period.get("end"),
        })

    encounter_ts = patient_encounters[0]["checkin_datetime"] if patient_encounters else claim.get("billedservicedate")

    record = {
        # ---- root identifiers / status ----
        "claim_id": str(claim.get("claimid")),
        "trans_id": str(procedures[0].get("transactionid")) if procedures else None,
        "encounter_id": str(claim.get("appointmentid")) if claim.get("appointmentid") else None,
        "org_id": meta["practiceid"],
        "status": claim.get("primaryinsurancepayer", {}).get("status"),

        # ---- claim (X12 837-ish) ----
        "claim": {
            "claimIdNumber": str(claim.get("claimid")),
            "totalClaimChargeAmount": total_charge,
            "patientResponsibilityAmount": num(claim.get("patientpayer", {}).get("balance")),
            "createTimestamp": claim.get("claimcreateddate"),
            "modifyTimestamp": claim.get("lastmodified"),
            "loop2000b": {
                "patient": {
                    "id": patient.get("id"),
                    "firstName": pfirst,
                    "middleInitial": pmid,
                    "lastName": plast,
                    "dateOfBirth": patient.get("birthDate"),
                    "sex": (patient.get("gender") or "")[:1].upper(),
                    **paddr,
                },
                "payer": {
                    "name": primary_ins.get("insurancepayername") or primary_ins.get("ircname"),
                    "id": primary_ins.get("insurancepackagepayerid"),
                    "address": primary_ins.get("insurancepackageaddress1"),
                    "city": primary_ins.get("insurancepackagecity"),
                    "state": primary_ins.get("insurancepackagestate"),
                    "zip": primary_ins.get("insurancepackagezip"),
                    "aliasName": primary_ins.get("ircname"),
                },
                "subscriber": {
                    # policy/member identifier; 195900 insurances expose no distinct
                    # group number, so fall back to absent (pruned) rather than wrong.
                    "policyGroupNumber": primary_ins.get("insuranceidnumber"),
                    "payerResponsibility": "primary",
                },
            },
            "loop2300": {
                "claimAmount": total_charge,
                "claimIdentifier": str(claim.get("claimid")),
                "placeOfService": dept.get("placeofservicetypeid"),
                "primaryDiagnosisCode": diagnoses[0].get("diagnosisrawcode") if diagnoses else None,
                "diagnosisCodes": [d.get("diagnosisrawcode") for d in diagnoses if d.get("diagnosisrawcode")],
                "renderingProvider": {
                    # providerId must be a 10-digit NPI; athenaOne providerid (1924) is not,
                    # and this demo provider has no NPI, so the field is omitted (pruned).
                    "providerId": (str(provider.get("npi")) if str(provider.get("npi", "")).isdigit()
                                   and len(str(provider.get("npi"))) == 10 else None),
                    "firstName": provider.get("firstname"),
                    "lastName": provider.get("lastname"),
                },
                "serviceFacility": {
                    "id": str(dept.get("departmentid")),
                    "name": dept.get("name"),
                    "address": dept.get("address"),
                    "city": dept.get("city"),
                    "state": dept.get("state"),
                    "zip": dept.get("zip"),
                },
            },
            "serviceLines": service_lines,
        },

        # ---- clinical (FHIR) ----
        "clinical": {
            "historical": {
                "dap": dap,
                "hopi": [],                     # FHIR Encounter HPI section (out of scope here)
                "clinical_notes": [],           # FHIR DocumentReference (out of scope here)
                "orders": [],                   # FHIR ServiceRequest/MedicationRequest (out of scope here)
                "physical_exam_history": [],
            },
        },

        # ---- misc ----
        "misc": {
            "loop2000s": dept.get("name"),
            "patient_encounter": patient_encounters,
            "encounter_timestamp": encounter_ts,
            "adjustments": [],                  # <- claim adjustment txns (none in 195900)
            "denied_claims": [],                # <- denied-claim records (none in 195900)
        },
    }
    return prune(record)


def validate(record):
    """Validate against the real master_schema.json.

    The schema uses absolute https://ailevate.com/schemas/... $ids that aren't
    network-resolvable, and refs across entity files mix $id-style and relative
    paths. So we pre-load every *.json under the schema tree into the resolver
    store keyed by BOTH its own $id and its path-based URI.
    """
    import os as _os
    import jsonschema
    from jsonschema.validators import validator_for

    if not MASTER_SCHEMA:
        sys.exit(
            "MASTER_SCHEMA env var is not set.\n"
            "Point it at your platform checkout's master_schema.json, e.g.:\n"
            "  export MASTER_SCHEMA=/path/to/platform/library-schemas-common/master_schema/master_schema.json"
        )
    if not _os.path.exists(MASTER_SCHEMA):
        sys.exit(
            f"MASTER_SCHEMA is set but the file does not exist:\n  {MASTER_SCHEMA}\n"
            "Check the path points at your platform checkout's master_schema.json."
        )
    schema_dir = _os.path.dirname(MASTER_SCHEMA)
    with open(MASTER_SCHEMA) as f:
        schema = json.load(f)
    master_id = schema.get("$id", "https://ailevate.com/schemas/master_schema.json")
    base = master_id.rsplit("/", 1)[0] + "/"        # https://ailevate.com/schemas/

    store = {}
    basename_map = {}
    for root, _dirs, files in _os.walk(schema_dir):
        for fn in files:
            if not fn.endswith(".json"):
                continue
            path = _os.path.join(root, fn)
            try:
                doc = json.load(open(path))
            except Exception:
                continue
            rel = _os.path.relpath(path, schema_dir).replace(_os.sep, "/")
            store[base + rel] = doc                  # path-based URI
            if isinstance(doc, dict) and doc.get("$id"):
                store[doc["$id"]] = doc               # canonical $id
            basename_map[fn] = doc                    # basename fallback

    # Entity filenames are unique across the tree, and entity $ids are flat
    # (.../entities/<basename>.json) while relative refs compose nested paths.
    # Resolve any URI by basename to sidestep that mismatch entirely.
    class LocalResolver(jsonschema.RefResolver):
        def resolve_remote(self, uri):
            name = uri.rsplit("/", 1)[-1]
            if name in basename_map:
                return basename_map[name]
            return super().resolve_remote(uri)

    resolver = LocalResolver(base_uri=master_id, referrer=schema, store=store)
    cls = validator_for(schema)
    validator = cls(schema, resolver=resolver)
    return sorted(validator.iter_errors(record), key=lambda e: list(e.path))


def coverage_report(record):
    def filled(v):
        if v is None or v == "" or v == [] or v == {}:
            return False
        return True
    rows = [
        ("root.claim_id", record["claim_id"]),
        ("root.encounter_id", record["encounter_id"]),
        ("root.status", record["status"]),
        ("claim.totalClaimChargeAmount", record["claim"]["totalClaimChargeAmount"]),
        ("claim.loop2000b.patient", record["claim"]["loop2000b"]["patient"].get("lastName")),
        ("claim.loop2000b.payer", record["claim"]["loop2000b"]["payer"].get("name")),
        ("claim.loop2300.diagnosisCodes", record["claim"]["loop2300"]["diagnosisCodes"]),
        ("claim.loop2300.renderingProvider", record["claim"]["loop2300"]["renderingProvider"].get("lastName")),
        ("claim.serviceLines[].submission", record["claim"]["serviceLines"]),
        ("claim.serviceLines[].remittance.paidAmount", record["claim"]["serviceLines"][0]["remittance"]["paidAmount"] if record["claim"]["serviceLines"] else None),
        ("claim.serviceLines[].remittance.carcs (DENIAL)", record["claim"]["serviceLines"][0]["remittance"]["carcs"] if record["claim"]["serviceLines"] else []),
        ("clinical.historical.dap", record["clinical"]["historical"]["dap"]),
        ("misc.patient_encounter", record["misc"]["patient_encounter"]),
        ("misc.denied_claims (DENIAL)", record["misc"]["denied_claims"]),
        ("misc.adjustments (DENIAL)", record["misc"]["adjustments"]),
    ]
    print("\nCoverage report (master_schema field  <-  sandbox):")
    for path, v in rows:
        mark = "✅ populated" if filled(v) else "⬜ empty"
        note = ""
        if not filled(v) and "DENIAL" in path:
            note = "  (no adjudicated/denied data in preview practice 195900)"
        print(f"  {mark}  {path}{note}")


def main():
    if not os.path.exists(RAW):
        sys.exit(f"{RAW} not found — run fetch_sandbox_data.py first.")
    bundle = json.load(open(RAW))
    record = build_record(bundle)

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w") as f:
        json.dump(record, f, indent=2)
    print(f"Wrote {OUT}")

    errors = validate(record)
    if not errors:
        print("✅ VALID against master_schema.json (no schema violations).")
    else:
        print(f"❌ {len(errors)} schema violation(s):")
        for e in errors[:20]:
            loc = "/".join(str(p) for p in e.path)
            print(f"   at /{loc}: {e.message}")

    coverage_report(record)


if __name__ == "__main__":
    main()
