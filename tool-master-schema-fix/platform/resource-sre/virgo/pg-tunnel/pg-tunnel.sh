#!/usr/bin/env bash
set -euo pipefail

ENV="${1:?Usage: $0 <dev|prod>}"

PGHOST="virgo-postgres.postgres.database.azure.com"

case "$ENV" in
  dev)
    PORT=15432
    NAMESPACE=dev
    DBNAME=virgo-db-dev
    ;;
  prod)
    PORT=25432
    NAMESPACE=prod
    DBNAME=virgo-db
    ;;
  *)
    echo "Unknown environment: $ENV"
    exit 1
    ;;
esac

NAME="pg-tunnel-$ENV"

cleanup() {
  echo ""
  echo "Cleaning up $ENV tunnel..."
  helm uninstall "$NAME" --namespace "$NAMESPACE" 2>/dev/null || true
  kubectl delete pod -l app="$NAME" --namespace "$NAMESPACE" --wait 2>/dev/null || true
  echo "Done."
}
trap cleanup EXIT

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

kubectl port-forward svc/"$NAME" "$PORT":5432 --namespace "$NAMESPACE"