#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$SCRIPT_DIR/localstack-local-es-helpers.sh"

require_local_elasticsearch "apply local bootstrap config"
wait_for_url "$AI_DATA_URL/api/v1/product-setup/status" "service-ai-data"

echo "Bootstrap is in progress, please wait..."

curl --fail-with-body --request POST \
  --url "$AI_DATA_URL/api/v1/product-setup/config/apply" \
  --header 'Content-Type: application/json' \
  --data '{
  "config": {
    "host": "http://localhost:9200",
    "basic_user": "elastic",
    "basic_pass": "elastic_password",
    "ca_certs": "",
    "verify_certs": false,
    "request_timeout": 30.0
  },
  "admin_email": "alexis.mineaud@ailevate.com"
}'

echo
echo "Bootstrap request completed."
echo "Available next steps:"
echo "  make cx-create-internal-user-local EMAIL=<email>"
echo "  make cx-create-first-org-local EMAIL=<email>"
