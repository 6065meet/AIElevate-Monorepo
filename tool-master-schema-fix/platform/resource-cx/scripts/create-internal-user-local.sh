#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$SCRIPT_DIR/localstack-local-es-helpers.sh"

EMAIL="${1:-${EMAIL:-}}"

if [[ -z "$EMAIL" ]]; then
  echo "Email is required." >&2
  echo "Usage: $0 <email>" >&2
  echo "   or: EMAIL=<email> make cx-create-internal-user-local" >&2
  exit 1
fi

if [[ "$EMAIL" != *@*.* ]]; then
  echo "Invalid email: $EMAIL" >&2
  exit 1
fi

require_local_elasticsearch "create an internal user"
wait_for_local_elasticsearch
wait_for_url "$UX_API_URL/health" "service-ux-api-webapp"

payload="$(
  EMAIL="$EMAIL" node -e '
    const email = process.env.EMAIL
    process.stdout.write(JSON.stringify({
      user: {
        email,
        active: true,
        roles: ["role_admin"],
        groups: []
      }
    }))
  '
)"

curl --fail-with-body --request POST \
  --url "$UX_API_URL/internal/users" \
  --header 'Content-Type: application/json' \
  --data "$payload"

echo
echo "Internal user '$EMAIL' is ready."
echo "Log in at http://localhost:5173/internal-login with this email."
