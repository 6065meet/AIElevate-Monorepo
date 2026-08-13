#!/usr/bin/env python3
"""
fetch_sandbox_data.py — Stage 1 of the master_schema demo (EXTRACT).

Pulls the raw athenahealth sandbox data needed to assemble one master_schema
record for a single patient/claim, and writes it to out/raw_sandbox_bundle.json.

It uses BOTH athenaOne surfaces, exactly as the coverage analysis describes:
  * athenahealth REST API (athenaCollector)  -> claim header, procedures,
    claim transactions, providers, insurances, department  (scope: athena/service/Athenanet.MDP.*)
  * athenaOne FHIR R4                          -> Patient, Coverage, Condition,
    Encounter  (scopes: system/<Resource>.read)

Auth is delegated to ../get_token.sh (which caches tokens). We fetch one REST
token and one FHIR token up front and reuse them.

Usage:
    python3 fetch_sandbox_data.py [--patient 1] [--claim <claimid>] [--dept 1]

All data is from athenahealth PREVIEW practice 195900 (the only sandbox the
self-serve app can reach). NOTE: this demo practice contains no adjudicated /
denied claims, so remittance/CARC/RARC fields come back empty — see README.
"""
import argparse
import json
import os
import subprocess
import sys
import urllib.parse
import urllib.request
import urllib.error

HERE = os.path.dirname(os.path.abspath(__file__))
SANDBOX_DIR = os.path.dirname(HERE)
GET_TOKEN = os.path.join(SANDBOX_DIR, "get_token.sh")

# Defaults are the athenahealth preview sandbox — the only practice a self-serve
# Developer Console app can reach. Override via env if needed.
PRACTICE_ID = os.environ.get("ATHENA_PRACTICE_ID", "195900")
HOST = os.environ.get("ATHENA_HOST", "https://api.preview.platform.athenahealth.com")
REST_BASE = f"{HOST}/v1/{PRACTICE_ID}"
FHIR_BASE = f"{HOST}/fhir/r4"

REST_SCOPE = "athena/service/Athenanet.MDP.*"
FHIR_SCOPE = " ".join([
    "system/Patient.read",
    "system/Coverage.read",
    "system/Condition.read",
    "system/Encounter.read",
])


def get_token(scope):
    """Call ../get_token.sh <scope> and return the access token."""
    res = subprocess.run([GET_TOKEN, scope], capture_output=True, text=True)
    if res.returncode != 0:
        sys.exit(f"token fetch failed for scope '{scope}':\n{res.stderr}")
    return res.stdout.strip()


def http_get(url, token, accept="application/json"):
    req = urllib.request.Request(url, headers={
        "Authorization": f"Bearer {token}",
        "Accept": accept,
    })
    try:
        with urllib.request.urlopen(req) as r:
            return json.load(r), r.status
    except urllib.error.HTTPError as e:
        try:
            body = json.load(e)
        except Exception:
            body = {"raw": e.read()[:200].decode("utf-8", "ignore")}
        return {"_error": body, "_status": e.code}, e.code


def rest(path, token, **params):
    url = f"{REST_BASE}{path}"
    if params:
        url += "?" + urllib.parse.urlencode(params)
    data, status = http_get(url, token)
    return data


def fhir(resource, token, **params):
    url = f"{FHIR_BASE}/{resource}"
    if params:
        url += "?" + urllib.parse.urlencode(params)
    data, status = http_get(url, token, accept="application/fhir+json")
    return data


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--patient", default="1", help="athenaOne patientid (REST). FHIR id is a-195900.E-<patient>.")
    ap.add_argument("--claim", default=None, help="specific claimid; default = first claim found for the patient")
    ap.add_argument("--dept", default="1", help="departmentid")
    args = ap.parse_args()

    print("Fetching tokens...", file=sys.stderr)
    rest_tok = get_token(REST_SCOPE)
    fhir_tok = get_token(FHIR_SCOPE)

    bundle = {
        "_meta": {
            "practiceid": PRACTICE_ID,
            "host": HOST,
            "patientid": args.patient,
            "departmentid": args.dept,
            "fhir_patient_id": f"a-{PRACTICE_ID}.E-{args.patient}",
            "note": "athenahealth preview sandbox; demo practice has no adjudicated/denied claims.",
        },
        "rest": {},
        "fhir": {},
    }

    pid, dept = args.patient, args.dept

    # --- REST: department, claims, transactions, provider, insurances --------
    print("REST: department, claims, transactions, provider, insurances...", file=sys.stderr)
    departments = rest("/departments", rest_tok, limit=50)
    dept_obj = next((d for d in departments.get("departments", []) if str(d.get("departmentid")) == str(dept)), None)
    bundle["rest"]["department"] = dept_obj

    claims = rest("/claims", rest_tok, departmentid=dept, patientid=pid,
                  showclaimdiagnoses="true", showservicelines="true")
    claim_list = claims.get("claims", []) if isinstance(claims, dict) else []
    if args.claim:
        claim = next((c for c in claim_list if str(c.get("claimid")) == str(args.claim)), None)
    else:
        claim = claim_list[0] if claim_list else None
    if not claim:
        sys.exit(f"No claim found for patient {pid} in dept {dept}: {json.dumps(claims)[:300]}")
    claim_id = claim.get("claimid")
    bundle["rest"]["claim"] = claim
    bundle["rest"]["claim_count_for_patient"] = claims.get("totalcount")

    bundle["rest"]["claimtransactions"] = rest(f"/claims/{claim_id}/claimtransactions", rest_tok)

    rp = claim.get("renderingproviderid")
    if rp:
        bundle["rest"]["rendering_provider"] = rest(f"/providers/{rp}", rest_tok)

    bundle["rest"]["insurances"] = rest(f"/patients/{pid}/insurances", rest_tok, departmentid=dept)

    # --- FHIR: Patient, Coverage, Condition, Encounter -----------------------
    print("FHIR: Patient, Coverage, Condition, Encounter...", file=sys.stderr)
    fhir_pid = f"a-{PRACTICE_ID}.E-{pid}"
    bundle["fhir"]["Patient"] = fhir(f"Patient/{fhir_pid}", fhir_tok)
    bundle["fhir"]["Coverage"] = fhir("Coverage", fhir_tok, patient=fhir_pid)
    bundle["fhir"]["Condition"] = fhir("Condition", fhir_tok, patient=fhir_pid)
    bundle["fhir"]["Encounter"] = fhir("Encounter", fhir_tok, patient=fhir_pid)

    out_dir = os.path.join(HERE, "out")
    os.makedirs(out_dir, exist_ok=True)
    out_path = os.path.join(out_dir, "raw_sandbox_bundle.json")
    with open(out_path, "w") as f:
        json.dump(bundle, f, indent=2)
    print(f"\nWrote {out_path}", file=sys.stderr)
    print(f"  claim {claim_id}  |  procedures: {len(claim.get('procedures', []))}  |  "
          f"transactions: {len(bundle['rest']['claimtransactions']) if isinstance(bundle['rest']['claimtransactions'], list) else 'n/a'}  |  "
          f"FHIR Patient: {bundle['fhir']['Patient'].get('resourceType')}", file=sys.stderr)


if __name__ == "__main__":
    main()
