#!/usr/bin/env bash
set -euo pipefail

REPO_DIR="$(cd "$(dirname "$0")" && pwd)"

# Detect shell config file
if [ -f "$HOME/.zshrc" ]; then
  SHELL_RC="$HOME/.zshrc"
elif [ -f "$HOME/.bashrc" ]; then
  SHELL_RC="$HOME/.bashrc"
else
  SHELL_RC="$HOME/.bashrc"
fi

# Bail if already installed
if grep -q "# pg-tunnel" "$SHELL_RC" 2>/dev/null; then
  echo "pg-tunnel is already installed in $SHELL_RC"
  echo "To reinstall, remove the pg-tunnel block from $SHELL_RC and run this script again."
  exit 0
fi

cat >> "$SHELL_RC" << EOF

# pg-tunnel
pg-tunnel() {
  local ENV="\${1:?Usage: pg-tunnel <dev|prod>}"
  local PGHOST="virgo-postgres.postgres.database.azure.com"

  case "\$ENV" in
    dev)  local PORT=15432 NAMESPACE=dev  DBNAME=virgo-db-dev ;;
    prod) local PORT=25432 NAMESPACE=prod DBNAME=virgo-db ;;
    *)    echo "Unknown environment: \$ENV"; return 1 ;;
  esac

  local NAME="pg-tunnel-\$ENV"

  _pg_tunnel_cleanup() {
    echo ""
    echo "Cleaning up \$ENV tunnel..."
    helm uninstall "\$NAME" --namespace "\$NAMESPACE" >/dev/null 2>&1 || true
  }
  trap _pg_tunnel_cleanup EXIT

  echo "Deploying \$ENV tunnel → \$PGHOST/\$DBNAME"

  helm install "\$NAME" "$REPO_DIR" \\
    --namespace "\$NAMESPACE" \\
    --set postgres.host="\$PGHOST" \\
    --set postgres.port=5432 \\
    --set local.port=5432 \\
    >/dev/null

  echo "Waiting for deployment..."
  kubectl wait --for=condition=available deployment/"\$NAME" \\
    --namespace "\$NAMESPACE" \\
    --timeout=60s

  echo ""
  echo "✅ Tunnel ready!"
  echo "→ psql -h localhost -p \$PORT -U <user> -d \$DBNAME"
  echo ""

  kubectl port-forward svc/"\$NAME" "\$PORT":5432 --namespace "\$NAMESPACE"
}
# end pg-tunnel
EOF

echo "✅ pg-tunnel installed to $SHELL_RC"
echo "Reload your shell: source $SHELL_RC"
