#!/usr/bin/env bash
#
# run.sh — end-to-end demo: build one sample master_schema record from the
# athenahealth sandbox and validate it against the real master_schema.json.
#
# Usage:
#   ./run.sh [patientid] [claimid]
#
# Examples:
#   ./run.sh            # patient 1, first claim found
#   ./run.sh 1 6033     # patient 1, claim 6033
#
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"

# Validation in stage 2 needs the platform master_schema.json. Fail fast (before
# hitting the API) if it isn't pointed at.
if [ -z "${MASTER_SCHEMA:-}" ]; then
  echo "error: set MASTER_SCHEMA to your platform checkout's master_schema.json, e.g.:" >&2
  echo "  export MASTER_SCHEMA=/path/to/platform/library-schemas-common/master_schema/master_schema.json" >&2
  exit 1
fi

PATIENT="${1:-1}"
CLAIM_ARG=()
[ -n "${2:-}" ] && CLAIM_ARG=(--claim "$2")

echo "==> Stage 1: fetch raw sandbox data (FHIR + REST) for patient $PATIENT"
python3 fetch_sandbox_data.py --patient "$PATIENT" "${CLAIM_ARG[@]}"

echo
echo "==> Stage 2: map to master_schema record + validate"
python3 build_master_schema_record.py

echo
echo "==> Outputs in ./out/"
ls -1 out/
