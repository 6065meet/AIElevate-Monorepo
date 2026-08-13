# pg-tunnel

Simple, ephemeral access to a private Azure PostgreSQL Flexible Server via AKS using `socat` and `kubectl port-forward`.

No VPN. No Bastion. No public exposure.

## How it works

```
Laptop → kubectl port-forward → AKS pod (socat) → PostgreSQL Flexible Server
```

The tunnel deploys a temporary `socat` proxy pod into the target Kubernetes namespace, waits for it to be ready, then opens a port-forward to your local machine. On Ctrl+C, everything is cleaned up automatically.

## Infrastructure

- Single AKS cluster with two namespaces: `dev` and `prod`
- Single PostgreSQL Flexible Server: `virgo-postgres.postgres.database.azure.com`
- Two databases: `virgo-db-dev` (dev) and `virgo-db` (prod)

## Requirements

- `kubectl` configured for the AKS cluster
- `helm` 3+
- `az` CLI, logged in to ACR

## Setup

### Option A - Shell function (recommended)

Registers a `pg-tunnel` command in your shell so you can call it from anywhere.

**Linux / macOS:**
```bash
chmod +x install.sh
./install.sh
source ~/.zshrc  # or ~/.bashrc
```

**Windows (PowerShell):**
```powershell
.\install.ps1
```
Then restart PowerShell.

Then call it from anywhere:
```bash
pg-tunnel dev
pg-tunnel prod
```

### Option B - Direct script (no setup required)

**Linux / macOS:**
```bash
chmod +x pg-tunnel.sh
./pg-tunnel.sh dev
./pg-tunnel.sh prod
```

**Windows (PowerShell):**
```powershell
.\pg-tunnel.ps1 dev
.\pg-tunnel.ps1 prod
```

---

When the tunnel is ready, the exact `psql` command to connect is printed. Press Ctrl+C to stop - the pod and Helm release are deleted automatically.

## Environment reference

| Env  | Local port | Namespace | Database     |
|------|------------|-----------|--------------|
| dev  | 15432      | dev       | virgo-db-dev |
| prod | 25432      | prod      | virgo-db     |

## Manual cleanup (if needed)

```bash
helm uninstall pg-tunnel-dev --namespace dev
helm uninstall pg-tunnel-prod --namespace prod
```

## Releasing a new chart version (SRE)

```bash
helm package .
helm push pg-tunnel-*.tgz oci://ailevate.azurecr.io/resource-sre
```