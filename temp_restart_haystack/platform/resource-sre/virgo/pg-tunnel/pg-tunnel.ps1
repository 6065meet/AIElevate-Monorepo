param(
    [string]$Env
)

if (-not $Env) {
    Write-Host "Usage: .\pg-tunnel.ps1 <dev|prod>"
    exit 1
}

if ($Env -notin @("dev", "prod")) {
    Write-Host "Unknown environment: $Env"
    Write-Host "Usage: .\pg-tunnel.ps1 <dev|prod>"
    exit 1
}

$PGHOST = "virgo-postgres.postgres.database.azure.com"

switch ($Env) {
    "dev" {
        $PORT = 15432
        $NAMESPACE = "dev"
        $DBNAME = "virgo-db-dev"
    }
    "prod" {
        $PORT = 25432
        $NAMESPACE = "prod"
        $DBNAME = "virgo-db"
    }
}

$NAME = "pg-tunnel-$Env"

function Cleanup {
    Write-Host ""
    Write-Host "Cleaning up $Env tunnel..."
    helm uninstall $NAME --namespace $NAMESPACE | Out-Null
}

# Ensure cleanup runs on exit (Ctrl+C included)
$null = Register-EngineEvent PowerShell.Exiting -Action { Cleanup }

Write-Host "Deploying $Env tunnel → $PGHOST/$DBNAME"

helm install $NAME . `
    --namespace $NAMESPACE `
    --set postgres.host=$PGHOST `
    --set postgres.port=5432 `
    --set local.port=5432 | Out-Null

Write-Host "Waiting for deployment..."
kubectl wait --for=condition=available deployment/$NAME --namespace $NAMESPACE --timeout=60s | Out-Null

Write-Host ""
Write-Host "✅ Tunnel ready!"
Write-Host "→ psql -h localhost -p $PORT -U <user> -d $DBNAME"
Write-Host ""

kubectl port-forward svc/$NAME "$PORT`:5432" --namespace $NAMESPACE