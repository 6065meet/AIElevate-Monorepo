#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$SCRIPT_DIR/localstack-local-es-helpers.sh"

EMAIL="${1:-${EMAIL:-}}"
ORG_NAME="${2:-${ORG_NAME:-MyOrg}}"
NEXTGEN_SQL_PASSWORD="${NEXTGEN_SQL_PASSWORD:-}"
NEXTGEN_SMB_PASSWORD="${NEXTGEN_SMB_PASSWORD:-}"
NEXTGEN_SQL_HOST="${NEXTGEN_SQL_HOST:-128.24.106.89}"
NEXTGEN_SQL_PORT="${NEXTGEN_SQL_PORT:-1433}"
NEXTGEN_SQL_USER="${NEXTGEN_SQL_USER:-sa}"
NEXTGEN_SQL_DATABASE="${NEXTGEN_SQL_DATABASE:-NgProd}"
NEXTGEN_SMB_HOST="${NEXTGEN_SMB_HOST:-nextgenclaimpdf.file.core.windows.net}"
NEXTGEN_SMB_PORT="${NEXTGEN_SMB_PORT:-445}"
NEXTGEN_SMB_USER="${NEXTGEN_SMB_USER:-nextgenclaimpdf}"
NEXTGEN_SMB_SHARE="${NEXTGEN_SMB_SHARE:-nextgen-claims}"

prompt_secret() {
  local prompt="$1"
  local var_name="$2"

  if [[ ! -t 0 ]]; then
    echo "$prompt is required. Run this command from an interactive terminal." >&2
    exit 1
  fi

  read -rp "$prompt: " "$var_name"
  echo
}

if [[ -z "$EMAIL" ]]; then
  echo "Administrator email is required." >&2
  echo "Usage: make cx-create-first-org-local EMAIL=<email> [ORG_NAME=<org-name>]" >&2
  exit 1
fi

if [[ -z "$ORG_NAME" ]]; then
  echo "Organization name is required." >&2
  exit 1
fi

if [[ -z "$NEXTGEN_SQL_PASSWORD" ]]; then
  prompt_secret "NextGen SQL password" NEXTGEN_SQL_PASSWORD
fi

if [[ -z "$NEXTGEN_SMB_PASSWORD" ]]; then
  prompt_secret "NextGen SMB password" NEXTGEN_SMB_PASSWORD
fi

if [[ -z "$NEXTGEN_SQL_PASSWORD" || -z "$NEXTGEN_SMB_PASSWORD" ]]; then
  echo "NextGen connection passwords are required." >&2
  exit 1
fi

required_connection_fields=(
  NEXTGEN_SQL_HOST
  NEXTGEN_SQL_PORT
  NEXTGEN_SQL_USER
  NEXTGEN_SQL_DATABASE
  NEXTGEN_SMB_HOST
  NEXTGEN_SMB_PORT
  NEXTGEN_SMB_USER
  NEXTGEN_SMB_SHARE
)

for field in "${required_connection_fields[@]}"; do
  if [[ -z "${!field}" ]]; then
    echo "$field is required." >&2
    exit 1
  fi
done

if [[ ! "$NEXTGEN_SQL_PORT" =~ ^[0-9]+$ ]]; then
  echo "NEXTGEN_SQL_PORT must be numeric." >&2
  exit 1
fi

if [[ ! "$NEXTGEN_SMB_PORT" =~ ^[0-9]+$ ]]; then
  echo "NEXTGEN_SMB_PORT must be numeric." >&2
  exit 1
fi

if [[ "$EMAIL" != *@*.* ]]; then
  echo "Invalid email: $EMAIL" >&2
  exit 1
fi

require_local_elasticsearch "create a local organization"
wait_for_local_elasticsearch
wait_for_url "$UX_API_URL/health" "service-ux-api-webapp"

cookie_jar="$(mktemp)"
trap 'rm -f "$cookie_jar"' EXIT

login_payload="$(
  EMAIL="$EMAIL" node -e '
    process.stdout.write(JSON.stringify({ email: process.env.EMAIL }))
  '
)"

if ! curl --fail-with-body --request POST \
  --url "$UX_API_URL/internal/auth/login" \
  --header 'Content-Type: application/json' \
  --cookie-jar "$cookie_jar" \
  --data "$login_payload"; then
  echo >&2
  echo "Failed to authenticate internal user '$EMAIL'." >&2
  echo "Create it first with:" >&2
  echo "  make cx-create-internal-user-local EMAIL=$EMAIL" >&2
  exit 1
fi

payload="$(
  EMAIL="$EMAIL" ORG_NAME="$ORG_NAME" \
    NEXTGEN_SQL_PASSWORD="$NEXTGEN_SQL_PASSWORD" \
    NEXTGEN_SMB_PASSWORD="$NEXTGEN_SMB_PASSWORD" \
    NEXTGEN_SQL_HOST="$NEXTGEN_SQL_HOST" \
    NEXTGEN_SQL_PORT="$NEXTGEN_SQL_PORT" \
    NEXTGEN_SQL_USER="$NEXTGEN_SQL_USER" \
    NEXTGEN_SQL_DATABASE="$NEXTGEN_SQL_DATABASE" \
    NEXTGEN_SMB_HOST="$NEXTGEN_SMB_HOST" \
    NEXTGEN_SMB_PORT="$NEXTGEN_SMB_PORT" \
    NEXTGEN_SMB_USER="$NEXTGEN_SMB_USER" \
    NEXTGEN_SMB_SHARE="$NEXTGEN_SMB_SHARE" node -e '
    const email = process.env.EMAIL
    const orgName = process.env.ORG_NAME
    const sqlPassword = Buffer.from(process.env.NEXTGEN_SQL_PASSWORD ?? "", "utf-8").toString("base64")
    const smbPassword = Buffer.from(process.env.NEXTGEN_SMB_PASSWORD ?? "", "utf-8").toString("base64")
    const sqlPort = Number(process.env.NEXTGEN_SQL_PORT)
    const smbPort = Number(process.env.NEXTGEN_SMB_PORT)
    process.stdout.write(JSON.stringify({
      name: orgName,
      description: "",
      ehr_vendor_id: "nextgen",
      administrators: [email],
      connections: [
        {
          name: "NextGen SQL Connection",
          type: "sql",
          frequency: "daily",
          config: {
            type: "sql",
            host: process.env.NEXTGEN_SQL_HOST,
            port: sqlPort,
            user: process.env.NEXTGEN_SQL_USER,
            password: sqlPassword,
            database: process.env.NEXTGEN_SQL_DATABASE
          }
        },
        {
          name: "NextGen File Share Connection",
          type: "smb",
          frequency: "daily",
          config: {
            type: "smb",
            host: process.env.NEXTGEN_SMB_HOST,
            port: smbPort,
            user: process.env.NEXTGEN_SMB_USER,
            password: smbPassword,
            share: process.env.NEXTGEN_SMB_SHARE
          }
        }
      ]
    }))
  '
)"

curl --fail-with-body --request POST \
  --url "$UX_API_URL/organizations/multiconnection/create" \
  --header 'Content-Type: application/json' \
  --cookie "$cookie_jar" \
  --data "$payload"
