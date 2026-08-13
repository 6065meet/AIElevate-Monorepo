$ProfilePath = $PROFILE.CurrentUserAllHosts

# Create profile file if it doesn't exist
if (-not (Test-Path $ProfilePath)) {
    New-Item -ItemType File -Path $ProfilePath -Force | Out-Null
}

# Remove old pg-tunnel block if exists
$ProfileContent = Get-Content $ProfilePath -Raw -ErrorAction SilentlyContinue
if ($ProfileContent -match "# pg-tunnel") {
    $ProfileContent = $ProfileContent -replace "(?s)`n# pg-tunnel.*?# end pg-tunnel", ""
    Set-Content -Path $ProfilePath -Value $ProfileContent
    Write-Host "🗑️ Removed old pg-tunnel from $ProfilePath"
}

$FunctionBlock = @"

# pg-tunnel
function pg-tunnel {
    param(
        [string]`$Env
    )

    if (-not `$Env) {
        Write-Host "Usage: pg-tunnel <dev|prod>"
        return
    }

    if (`$Env -notin @("dev", "prod")) {
        Write-Host "Unknown environment: `$Env"
        Write-Host "Usage: pg-tunnel <dev|prod>"
        return
    }

    `$PGHOST = "virgo-postgres.postgres.database.azure.com"

    switch (`$Env) {
        "dev"  { `$PORT = 15432; `$NAMESPACE = "dev";  `$DBNAME = "virgo-db-dev" }
        "prod" { `$PORT = 25432; `$NAMESPACE = "prod"; `$DBNAME = "virgo-db" }
    }

    `$NAME = "pg-tunnel-`$Env"

    Write-Host "Deploying `$Env tunnel → `$PGHOST/`$DBNAME"

    # Cleanup any leftover tunnel
    helm uninstall `$NAME --namespace `$NAMESPACE 2>`$null
    kubectl delete pod -l app=`$NAME --namespace `$NAMESPACE 2>`$null
    lsof -ti:`$PORT | ForEach-Object { kill -9 `$_ } 2>`$null

    # Login to ACR
    `$token = (az acr login --name ailevate --expose-token --output json 2>`$null | ConvertFrom-Json).accessToken
    helm registry login ailevate.azurecr.io --username 00000000-0000-0000-0000-000000000000 --password `$token 2>`$null

    helm install `$NAME oci://ailevate.azurecr.io/resource-sre/pg-tunnel ``
        --namespace `$NAMESPACE ``
        --set postgres.host=`$PGHOST ``
        --set postgres.port=5432 ``
        --set local.port=5432 | Out-Null

    Write-Host "Waiting for deployment..."
    kubectl wait --for=condition=available deployment/`$NAME --namespace `$NAMESPACE --timeout=60s | Out-Null

    Write-Host ""
    Write-Host "✅ Tunnel ready!"
    Write-Host "→ psql -h localhost -p `$PORT -U <user> -d `$DBNAME"
    Write-Host ""

    try {
        kubectl port-forward svc/`$NAME "`$PORT```:5432" --namespace `$NAMESPACE
    } finally {
        Write-Host ""
        Write-Host "Cleaning up `$Env tunnel..."
        helm uninstall `$NAME --namespace `$NAMESPACE | Out-Null
        kubectl delete pod -l app=`$NAME --namespace `$NAMESPACE --wait | Out-Null
        Write-Host "Done."
    }
}
# end pg-tunnel
"@

Add-Content -Path $ProfilePath -Value $FunctionBlock

Write-Host "✅ pg-tunnel installed to $ProfilePath"
Write-Host "Restart PowerShell to start using: pg-tunnel dev / pg-tunnel prod"