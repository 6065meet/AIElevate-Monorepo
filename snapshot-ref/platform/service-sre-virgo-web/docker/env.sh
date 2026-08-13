#!/bin/sh
set -e
# Generate runtime config from environment variables.
# This runs at container startup so K8s env vars are available.

cat <<EOF > /app/refine/config.js
window.__VIRGO_CONFIG__ = {
  VITE_API_URL: "${VITE_API_URL:-}",
  VITE_API_VERSION_URL: "${VITE_API_VERSION_URL:-}",
  VITE_NODE_ENV: "${VITE_NODE_ENV:-}",
  VITE_OTEL_EXPORTER_OTLP_ENDPOINT: "${VITE_OTEL_EXPORTER_OTLP_ENDPOINT:-}",
  VITE_SERVICE_NAME: "${VITE_SERVICE_NAME:-}",
  VITE_SERVICE_NAMESPACE: "${VITE_SERVICE_NAMESPACE:-}",
};
EOF

exec serve -s
