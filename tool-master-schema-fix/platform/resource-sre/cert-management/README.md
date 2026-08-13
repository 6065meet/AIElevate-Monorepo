# Certificate Management & Azure Key Vault Automation

This repository provides an automated, pre-flight validated workflow for sanitizing, validating, and uploading wildcard SSL/TLS certificates to the central Azure Key Vault (`ailevate-sre-certs`). 

By shifting validation to this local push-mechanism, we guarantee that only cryptographically matching, properly formatted (RFC/PEM compliant) certificates land in Azure. This completely isolates our downstream Kubernetes pipelines from malformed keys or expired certificate outages.

---

## Architecture Overview

```text
[Local Laptop]                               [Azure Key Vault]               [AKS Cluster Fleet]
 ├── Drop crt/key into flavor folder          
 ├── Run upload-cert-bundle.sh  ─────────>  ├── flavor-wildcard-crt         
 └── Auto-Stitch Fullchain                   ├── flavor-wildcard-key   ───>  Downstream Push Pipeline
                                             ├── flavor-fullchain-crt        (Creates/Updates K8s Secrets)
                                             └── flavor-wildcard-csr
```

---

## Directory Structure

Maintain this layout exactly. The scripts rely on relative path mapping to locate files and the global intermediate authority.

```text
.
├── dev/
├── eng/
├── prod/
├── staging/
├── test/
├── DigiCertCA.crt             # Global Intermediate CA (Do not rename)
├── README.md                  # This file
├── upload-cert-bundle.sh      # Main bundle orchestration & sanitation script
└── upload-global-ca.sh        # Infrastructure lifecycle script (Run once every 5 years)
```

---

## Prerequisites

Before executing either script, the engineer's local machine must meet the following baseline requirements:

1. **Azure CLI (`az`):** Installed and authenticated.
2. **OpenSSL:** Available in the path (`openssl` v1.1.1 or v3.x).
3. **Python 3:** Used internally by the scripts for reliable cross-platform ISO 8601 date parsing.
4. **Permissions:** Your Azure account must have **Key Vault Secrets Officer** (or equivalent data-plane write access) on the `ailevate-sre-certs` vault.

### Initial Login Verification
Run these commands in your terminal before execution:
```bash
# Authenticate with Azure
az login

# The scripts automatically target the "SRE Sub" subscription context.
# Verify you have visibility into this subscription:
az account list --query "[?name=='SRE Sub']"
```

---

## Step-by-Step Execution Guide

### Step 1: Stage the Raw Certificate Files
Navigate into the directory corresponding to your targeted environment flavor (`dev`, `test`, `staging`, `eng`, or `prod`). Drop your raw files from DigiCert or Keeper inside. 

The script does not care about the filenames, but it strictly enforces the following rules per folder:
* **Exactly one** `.crt` file must be present.
* **Exactly one** key file (`.key` or `.pkey`) must be present.
* **Maximum of one** optional `.csr` file can be present (if missing, it is skipped automatically).

> **Note on Production:** Production uses Elliptic Curve keys. Ensure the production folder contains your `.pkey` file along with the corresponding `.crt`.

### Step 2: Set Script Execution Permissions
If running for the first time on your laptop, ensure the automation scripts are executable:
```bash
chmod +x upload-cert-bundle.sh upload-global-ca.sh
```

### Step 3: Run the Bundle Upload Automation
Execute the bundle script from the **root of the repository**, passing the target flavor as the sole argument:

```bash
# Example: Deploying the test environment bundle
./upload-cert-bundle.sh test

# Example: Deploying the production wildcard bundle
./upload-cert-bundle.sh prod
```

---

## What the Automation Handles Under the Hood

When you execute `./upload-cert-bundle.sh <flavor>`, the script executes five production checks in memory before touching Azure resources:

1. **PEM Sanitization:** Converts flat single-line strings, space-polluted text arrays, or mismatched carriage returns (`\r\n`) into pristine, RFC-compliant PEM blocks wrapped cleanly at 64 characters per line.
2. **Cryptographic Modulus Validation:** Direct public key comparison ensures the certificate and private key form a valid cryptographic pair. If they do not match, the script halts instantly with a `FATAL ERROR` and uploads nothing.
3. **Dynamic Fullchain Stitching:** Reads the environment's leaf cert, combines it with the root `DigiCertCA.crt`, and creates a standalone unified fullchain block required by Kubernetes Ingress Controllers (Nginx, AGIC, Traefik).
4. **Metadata Extraction:** Extracts the real expiration timestamp from the X509 metadata via OpenSSL.
5. **AKV Injection with Alerts:** Uploads the components as clean Azure Key Vault Secrets, explicitly applying the certificate's expiration timestamp to **all** components to trigger native Azure native certificate expiration alerts.

---

## Key Vault Secret Mapping

The secrets will be created or updated as new versions under the hardcoded vault `ailevate-sre-certs`. 

| Local File Inside Folder | Generated Key Vault Secret Name | Type | Purpose |
| :--- | :--- | :--- | :--- |
| Any `.crt` | `<flavor>-wildcard-crt` | Secret | Standalone Leaf Certificate |
| Any `.key` / `.pkey` | `<flavor>-wildcard-key` | Secret | Standalone Private Key (RSA or EC) |
| Generated on-the-fly | `<flavor>-fullchain-crt` | Secret | Leaf Cert + DigiCertCA Combined |
| Any `.csr` (Optional) | `<flavor>-wildcard-csr` | Secret | Certificate Signing Request Record |

---

## Verification

To verify that the secrets successfully landed in Key Vault and have the correct expiration alerting parameters configured, run the following Azure CLI verification command:

```bash
az keyvault secret list \
  --vault-name "ailevate-sre-certs" \
  --query "[?contains(name, 'test-')].{Name:name, Expires:attributes.expires}" \
  -o table
```

---

## Downstream Kubernetes Consumption

The Azure pipeline uses a **push architecture** to deliver these components to AKS. 

1. The pipeline triggers (manually or via webhook/schedule) and targets the chosen environment.
2. It fetches the updated `<flavor>-fullchain-crt` and `<flavor>-wildcard-key` text strings straight from the `ailevate-sre-certs` Key Vault into secure memory.
3. It performs an in-memory execution loop to deliver the objects to Kubernetes without writing plain-text keys to physical disks:

```bash
kubectl create secret tls wildcard-tls-secret \
  --cert=fullchain.crt \
  --key=wildcard.key \
  --namespace="target-tenant-namespace" \
  --dry-run=client -o yaml | kubectl apply -f -
```

---

## Global Intermediate Authority Maintenance (`upload-global-ca.sh`)

The intermediate authority certificate (`DigiCertCA.crt`) changes rarely (typically once every 5 to 10 years). Because it is a global dependency shared across all environment bundles, its lifecycle is decoupled from regular environment rotations.

If DigiCert updates their intermediate authority:
1. Replace the physical `DigiCertCA.crt` file at the root of this repository.
2. Execute the dedicated global upload script:
   ```bash
   ./upload-global-ca.sh
   ```
3. This updates the central `global-digicert-ca-crt` secret version inside Azure Key Vault. Subsequent bundle uploads will instantly use this new intermediate authority to generate fullchain objects.