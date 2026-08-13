# Break-the-Glass Access

## Overview

Break-the-glass (BTG) is an emergency access mechanism that provides temporary, read-only access to customer AKS clusters for troubleshooting purposes. Access is granted for a **60-minute window** and automatically revoked when the window expires.

### When to use it

- You are investigating a production incident and need to inspect cluster resources directly
- You have exhausted all available information from Grafana Cloud - logs, metrics, traces - and still cannot identify the root cause
- You have been explicitly asked by the SRE team to investigate a specific cluster

### When NOT to use it

- You want to check logs or metrics - use **Grafana Cloud** first, always
- You are curious about how a cluster is configured - this is not the right tool
- You want to make changes - BTG access is **read-only**, no changes can be made

---

## Prerequisites

Before requesting access, make sure you have the following tools installed on your machine:

### Azure CLI

```bash
# Windows
winget install Microsoft.AzureCLI

# macOS
brew install azure-cli
```

### kubectl

```bash
# Windows
winget install Kubernetes.kubectl

# macOS
brew install kubectl
```

### kubelogin

```bash
# Windows & macOS
az aks install-cli
```

### Entra ID account

Your Entra ID account must have MFA enabled. You will be prompted to authenticate during the connection process.

---

## Requesting Access

Access is requested through the internal platform access portal.

> 📋 **Refer to the internal platform access portal documentation for step-by-step instructions on how to submit a BTG request.**

Once your request is approved and processed, you will receive a notification confirming that access has been granted. At that point you have **60 minutes** to connect and investigate.

---

## Connecting to the Cluster

There are two ways to connect - using the helper script (recommended) or manually.

---

### Option 1 - Helper Script (Recommended)

The helper script wraps all connection steps into a single command.

#### Installation

Add the following function to your `~/.zshrc` or `~/.bashrc`:

```bash
get-aks() {
  if [ -z "$1" ]; then
    echo "Usage: get-aks <customer>-<environment>"
    return 1
  fi

  local platform="$1"
  local rg="$platform"
  local cluster="$platform-platform"
  local environment="${platform##*-}"

  if [ "$environment" = "prod" ]; then
    local subscription="Production Sub"
  else
    local subscription="Dev Sub"
  fi

  echo "==> Clearing kubelogin token cache..."
  kubelogin remove-tokens

  echo "==> Setting subscription: $subscription"
  az account set --subscription "$subscription"

  echo "==> Fetching credentials for cluster: $cluster"
  az aks get-credentials \
    --resource-group "$rg" \
    --name "$cluster" \
    --subscription "$subscription" \
    --overwrite-existing

  echo "==> Converting kubeconfig for Entra ID authentication..."
  kubelogin convert-kubeconfig -l azurecli

  echo "==> Done. Connected to $cluster"
  kubectl cluster-info
}
```

Then reload your shell:

```bash
source ~/.zshrc
# or
source ~/.bashrc
```

#### Usage

```bash
get-aks <customer>-<environment>
```

For example:

```bash
get-aks customer-prod
```

### Option 1b - PowerShell

```pwsh
function Get-Aks {
    param (
        [Parameter(Mandatory)]
        [string]$Platform
    )

    $rg = $Platform
    $cluster = "$Platform-platform"
    $environment = $Platform.Split("-")[-1]
    $subscription = if ($environment -eq "prod") { "Production Sub" } else { "Dev Sub" }

    Write-Host "==> Clearing kubelogin token cache..."
    kubelogin remove-tokens

    Write-Host "==> Setting subscription: $subscription"
    az account set --subscription $subscription

    Write-Host "==> Fetching credentials for cluster: $cluster"
    az aks get-credentials `
        --resource-group $rg `
        --name $cluster `
        --subscription $subscription `
        --overwrite-existing

    Write-Host "==> Converting kubeconfig for Entra ID authentication..."
    kubelogin convert-kubeconfig -l azurecli

    Write-Host "==> Done. Connected to $cluster"
    kubectl cluster-info
}
```

Add the function to your PowerShell profile, save and reload.

```pwsh
. $PROFILE
```

#### Usage

```pwsh
Get-Aks customer-prod
```

---

### Option 2 - Manual

#### 1. Sign in to Azure CLI

```bash
az login
```

Follow the browser prompt to authenticate with your Entra ID account. MFA will be required.

#### 2. Set the correct subscription

```bash
az account set --subscription <subscription-name>
```

> If you are unsure which subscription the customer cluster is in, check with the SRE team.

#### 3. Clear kubelogin token cache

```bash
kubelogin remove-tokens
```

> If you experience authentication issues, also try `kubelogin remove-cache-dir` to do a full cache wipe.

#### 4. Fetch cluster credentials

```bash
az aks get-credentials \
  --resource-group <customer>-<environment> \
  --name <customer>-<environment>-platform \
  --overwrite-existing
```

#### 5. Convert kubeconfig for Entra ID authentication

```bash
kubelogin convert-kubeconfig -l azurecli
```

#### 6. Verify access

```bash
kubectl get pods -n front
kubectl get pods -n ai
```

If access has been granted correctly, you will see the pods running in those namespaces.

---

## What You Can Do

### Accessible namespaces

BTG access is scoped to two namespaces only:

| Namespace | Description |
|-----------|-------------|
| `front` | Frontend services |
| `ai` | AI platform services |

You do not have access to `kube-system` or any other namespace.

### Allowed operations

You can read and inspect resources but cannot make any changes. Examples of what you can do:

```bash
# List and inspect pods
kubectl get pods -n front
kubectl describe pod <pod-name> -n front

# Read logs
kubectl logs <pod-name> -n front
kubectl logs <pod-name> -n front --previous

# Inspect deployments, services, configmaps
kubectl get deployments -n ai
kubectl get services -n ai
kubectl get configmaps -n ai
kubectl describe deployment <name> -n ai

# Port-forward for local inspection
kubectl port-forward <pod-name> 8080:8080 -n front
```

### What is blocked

The following operations are explicitly blocked to protect cluster integrity:

| Operation | Reason |
|-----------|--------|
| `kubectl exec` | Cannot exec into pods |
| `kubectl delete` | Cannot delete any resources |
| `kubectl apply` | Cannot create or modify resources |
| `kubectl edit` | Cannot edit resources |
| Access to `kube-system` | Infrastructure namespace - SRE only |
| Access to secrets | Prevents credential exposure |

---

## Access Expiry

Your access window is **60 minutes** from the moment it is granted.

When the window expires:
- Your Azure role assignments are automatically revoked
- The next `kubectl` command you run will return a `Forbidden` error
- Your local kubeconfig becomes effectively useless - there is nothing to clean up

If you need more time, submit a new BTG request through the platform access portal. Each request is independently logged and auditable.

---

## Troubleshooting

### `Please run 'az login' to setup account`

Your Azure CLI session has expired. Run `az login` again and then re-run `kubelogin convert-kubeconfig -l azurecli`.

### `Forbidden` when running kubectl commands

Either your access has not been granted yet, or the 60-minute window has expired. Check your notification or submit a new request.

### `kubelogin: command not found`

kubelogin is not installed. Run `az aks install-cli` to install it.

### `Resource group / cluster not found`

You may be on the wrong subscription. Run `az account set --subscription <subscription-name>` and try again.

### Access granted but still getting `Forbidden`

Azure role assignment propagation can take a few minutes. Wait 2-3 minutes and try again.

### Persistent authentication issues

If you keep getting authentication errors even after `az login`, do a full cache wipe:

```bash
kubelogin remove-cache-dir
az aks get-credentials \
  --resource-group <customer>-<environment> \
  --name <customer>-<environment>-platform \
  --overwrite-existing
kubelogin convert-kubeconfig -l azurecli
```