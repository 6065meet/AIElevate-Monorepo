#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
LOCALSTACK_DIR="$REPO_ROOT/resource-cx/localstack"
ECOSYSTEM_CONFIG="$LOCALSTACK_DIR/dist/ecosystem.config.js"
AI_DATA_URL="http://localhost:8002"
UX_API_URL="http://localhost:3000"
ES_URL="${ES_URL:-http://localhost:9200}"
LOCAL_ES_USER="${LOCAL_ES_USER:-elastic}"
LOCAL_ES_PASSWORD="${LOCAL_ES_PASSWORD:-elastic_password}"

require_local_elasticsearch() {
  local action="$1"

  if [[ ! -f "$ECOSYSTEM_CONFIG" ]]; then
    echo "Localstack ecosystem config was not found at $ECOSYSTEM_CONFIG." >&2
    echo "Run localstack with a local Elasticsearch preset first." >&2
    exit 1
  fi

  local elastic_mode
  elastic_mode="$(
    node -e '
      const config = require(process.argv[1])
      const names = new Set((config.apps ?? []).map(app => app.name))
      if (names.has("elasticsearch-local")) {
        console.log("local")
      } else if (names.has("elasticsearch-port-forward")) {
        console.log("port-forward")
      } else {
        console.log("not-started")
      }
    ' "$ECOSYSTEM_CONFIG"
  )"

  case "$elastic_mode" in
    local)
      ;;
    port-forward)
      echo "Refusing to $action: Elasticsearch is port-forwarded." >&2
      echo "Use a local Elasticsearch preset such as default-local or cx-local." >&2
      exit 1
      ;;
    *)
      echo "Refusing to $action: Elasticsearch is not local." >&2
      echo "Use a local Elasticsearch preset such as default-local or cx-local." >&2
      exit 1
      ;;
  esac
}

wait_for_local_elasticsearch() {
  local health_url="$ES_URL/_cluster/health"

  for attempt in {1..60}; do
    if curl --fail --silent --output /dev/null \
      --connect-timeout 1 \
      --max-time 2 \
      --user "$LOCAL_ES_USER:$LOCAL_ES_PASSWORD" \
      "$health_url"; then
      return
    fi

    if [[ "$attempt" -eq 60 ]]; then
      echo "Timed out waiting for local Elasticsearch at $health_url." >&2
      echo "Check localstack status and Elasticsearch credentials before retrying." >&2
      exit 1
    fi

    sleep 1
  done
}

wait_for_url() {
  local url="$1"
  local label="$2"

  for attempt in {1..60}; do
    if curl --fail --silent --output /dev/null --connect-timeout 1 --max-time 2 "$url"; then
      return
    fi

    if [[ "$attempt" -eq 60 ]]; then
      echo "Timed out waiting for $label at $url." >&2
      echo "Check localstack status and related service logs before retrying." >&2
      exit 1
    fi

    sleep 1
  done
}
