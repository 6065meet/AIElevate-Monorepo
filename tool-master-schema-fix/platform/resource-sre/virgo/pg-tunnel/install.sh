#!/usr/bin/env bash
set -euo pipefail

# Detect shell config file
if [ -f "$HOME/.zshrc" ]; then
  SHELL_RC="$HOME/.zshrc"
elif [ -f "$HOME/.bashrc" ]; then
  SHELL_RC="$HOME/.bashrc"
else
  SHELL_RC="$HOME/.bashrc"
fi

# Remove old pg-tunnel block if exists
if grep -q "# pg-tunnel" "$SHELL_RC" 2>/dev/null; then
  echo "🗑️  Removing old pg-tunnel from $SHELL_RC..."
  sed -i.bak '/# pg-tunnel/,/# end pg-tunnel/d' "$SHELL_RC"
fi

cat >> "$SHELL_RC" << 'EOF'

# pg-tunnel
pg-tunnel() {
  local ENV="${1:?Usage: pg-tunnel <dev|prod>}"
  local PGHOST="virgo-postgres.postgres.database.azure.com"

  case "$ENV" in
    dev)  local PORT=15432 NAMESPACE=dev  DBNAME=virgo-db-dev ;;
    prod) local PORT=25432 NAMESPACE=prod DBNAME=virgo-db ;;
    *)    echo "Unknown environment: $ENV"; return 1 ;;
  esac

  local NAME="pg-tunnel-$ENV"
  local PF_PID

  TRAPINT() {
    echo ""
    echo "Cleaning up $ENV tunnel..."
    kill $PF_PID 2>/dev/null
    helm uninstall "$NAME" --namespace "$NAMESPACE" 2>/dev/null || true
    kubectl delete pod -l app="$NAME" --namespace "$NAMESPACE" --wait 2>/dev/null || true
    echo "Done."
  }

  echo "Deploying $ENV tunnel → $PGHOST/$DBNAME"

  # Cleanup any leftover tunnel
  helm uninstall "$NAME" --namespace "$NAMESPACE" 2>/dev/null || true
  kubectl delete pod -l app="$NAME" --namespace "$NAMESPACE" 2>/dev/null || true
  lsof -ti:"$PORT" | xargs kill -9 2>/dev/null || true

  az acr login --name ailevate >/dev/null 2>&1

  helm install "$NAME" oci://ailevate.azurecr.io/resource-sre/pg-tunnel \
    --namespace "$NAMESPACE" \
    --set postgres.host="$PGHOST" \
    --set postgres.port=5432 \
    --set local.port=5432 \
    >/dev/null

  echo "Waiting for deployment..."
  kubectl wait --for=condition=available deployment/"$NAME" \
    --namespace "$NAMESPACE" \
    --timeout=60s

  echo ""
  echo "✅ Tunnel ready!"
  echo "→ psql -h localhost -p $PORT -U <user> -d $DBNAME"
  echo ""

  {
    kubectl port-forward svc/"$NAME" "$PORT":5432 --namespace "$NAMESPACE" &
    PF_PID=$!
    wait $PF_PID
  } 2>/dev/null
}
# end pg-tunnel
EOF

echo "✅ pg-tunnel installed to $SHELL_RC"
echo "Reload your shell: source $SHELL_RC"