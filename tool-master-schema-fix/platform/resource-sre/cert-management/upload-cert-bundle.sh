#!/usr/bin/env bash

# ==============================================================================
# PREREQUISITES:
# 1. The Azure CLI (az) must be installed on your machine.
# 2. You must be authenticated. Run 'az login' before executing this script.
# 3. You must have Key Vault Secrets Officer RBAC role assigned
# 4. You must have valid files next to this script
# ==============================================================================

set -e

# Input validation
if [ -z "$1" ]; then
    echo "Error: Missing flavor parameter."
    echo "Usage: ./upload-cert-bundle.sh <flavor>"
    echo "Example: ./upload-cert-bundle.sh prod"
    exit 1
fi

FLAVOR=$(echo "$1" | tr '[:upper:]' '[:lower:]')

# Hardcoded Configuration
AKV_NAME="ailevate-sre-certs"
SUBSCRIPTION="SRE Sub"
ROOT_CA="DigiCertCA.crt"
TARGET_DIR="./$FLAVOR"

# Validate targeted flavors
if [[ ! "$FLAVOR" =~ ^(dev|test|staging|eng|prod)$ ]]; then
    echo "Error: Invalid flavor '$FLAVOR'. Must be dev, test, staging, eng, or prod."
    exit 1
fi

# Verify root CA and flavor folder exist
if [ ! -f "$ROOT_CA" ]; then
    echo "Error: Global CA file '$ROOT_CA' missing from root directory."
    exit 1
fi

if [ ! -d "$TARGET_DIR" ]; then
    echo "Error: Target folder '$TARGET_DIR' does not exist."
    exit 1
fi

# Use nullglob to cleanly handle missing files in arrays
shopt -s nullglob
CRTS=( "$TARGET_DIR"/*.crt )
KEYS=( "$TARGET_DIR"/*.key "$TARGET_DIR"/*.pkey )
CSRS=( "$TARGET_DIR"/*.csr )
shopt -u nullglob

# Validate File Counts
if [ ${#CRTS[@]} -ne 1 ]; then
    echo "Error: Expected exactly 1 .crt file in '$TARGET_DIR'. Found ${#CRTS[@]}."
    exit 1
fi

if [ ${#KEYS[@]} -ne 1 ]; then
    echo "Error: Expected exactly 1 key file (.key or .pkey) in '$TARGET_DIR'. Found ${#KEYS[@]}."
    exit 1
fi

if [ ${#CSRS[@]} -gt 1 ]; then
    echo "Error: Too many .csr files in '$TARGET_DIR'. Found ${#CSRS[@]}."
    exit 1
fi

RAW_CRT="${CRTS[0]}"
RAW_KEY="${KEYS[0]}"

# ------------------------------------------------------------------------------
# INTERNALS: Universal Multi-Block PEM Sanitizer Function
# ------------------------------------------------------------------------------
sanitize_pem() {
    local input_file=$1
    local output_file=$2

    > "$output_file" # Clear target file

    # Sequentially process only the blocks actually present inside the file
    for block_type in "EC PARAMETERS" "EC PRIVATE KEY" "PRIVATE KEY" "CERTIFICATE REQUEST" "CERTIFICATE"; do
        if grep -q "BEGIN $block_type" "$input_file"; then
            local block_data
            block_data=$(sed -n "/-----BEGIN $block_type-----/,/-----END $block_type-----/p" "$input_file" | sed -e 's/-----BEGIN [^-]*-----//g' -e 's/-----END [^-]*-----//g' | tr -d '[:space:]')
            
            echo "-----BEGIN $block_type-----" >> "$output_file"
            echo "$block_data" | fold -w 64 >> "$output_file"
            echo "-----END $block_type-----" >> "$output_file"
        fi
    done
}

# Setup temporary directory for sanitized files (auto-deleted on exit)
TMP_DIR=$(mktemp -d)
trap 'rm -rf "$TMP_DIR"' EXIT

SAN_CRT="$TMP_DIR/sanitized.crt"
SAN_KEY="$TMP_DIR/sanitized.key"
TMP_FULLCHAIN="$TMP_DIR/fullchain.crt"

echo "Sanitizing file formats and newlines..."
sanitize_pem "$RAW_CRT" "$SAN_CRT"
sanitize_pem "$RAW_KEY" "$SAN_KEY"

# ------------------------------------------------------------------------------
# Universal Cryptographic Match Check (Direct Public Key Comparison)
# ------------------------------------------------------------------------------
echo "Verifying that certificate and private key match..."
CRT_MD5=$(openssl x509 -in "$SAN_CRT" -noout -pubkey | openssl md5 | awk '{print $NF}')
KEY_MD5=$(openssl pkey -in "$SAN_KEY" -pubout 2>/dev/null | openssl md5 | awk '{print $NF}')

if [ "$CRT_MD5" != "$KEY_MD5" ]; then
    echo "FATAL ERROR: The certificate and key do not match cryptographically!"
    exit 1
fi
echo "Match confirmed."

# Azure Subscription Context Setup
echo "Setting active Azure Subscription to: $SUBSCRIPTION..."
az account set --subscription "$SUBSCRIPTION"

# Expiration Date Extraction
echo "Extracting expiration date from certificate..."
RAW_DATE=$(openssl x509 -enddate -noout -in "$SAN_CRT" | cut -d= -f2)
EXPIRES_ISO=$(python3 -c "from datetime import datetime; import sys; raw=sys.argv[1].strip(); print(datetime.strptime(' '.join(raw.split()), '%b %d %H:%M:%S %Y %Z').strftime('%Y-%m-%dT%H:%M:%SZ'))" "$RAW_DATE")

# Assemble the fullchain
cat "$SAN_CRT" "$ROOT_CA" > "$TMP_FULLCHAIN"

# ------------------------------------------------------------------------------
# Execution Layer (AKV Uploads)
# ------------------------------------------------------------------------------
echo "Uploading $FLAVOR bundle components to AKV [$AKV_NAME] expiring on $EXPIRES_ISO..."

# Upload Leaf Certificate
az keyvault secret set --vault-name "$AKV_NAME" --name "${FLAVOR}-wildcard-crt" --file "$SAN_CRT" --expires "$EXPIRES_ISO" --output none

# Upload Private Key
az keyvault secret set --vault-name "$AKV_NAME" --name "${FLAVOR}-wildcard-key" --file "$SAN_KEY" --expires "$EXPIRES_ISO" --output none

# Upload Fullchain Certificate
az keyvault secret set --vault-name "$AKV_NAME" --name "${FLAVOR}-fullchain-crt" --file "$TMP_FULLCHAIN" --expires "$EXPIRES_ISO" --output none

# Optional Upload CSR
if [ ${#CSRS[@]} -eq 1 ]; then
    SAN_CSR="$TMP_DIR/sanitized.csr"
    sanitize_pem "${CSRS[0]}" "$SAN_CSR"
    echo "Found optional CSR file. Sanitizing and uploading..."
    az keyvault secret set --vault-name "$AKV_NAME" --name "${FLAVOR}-wildcard-csr" --file "$SAN_CSR" --expires "$EXPIRES_ISO" --output none
else
    echo "No CSR found in '$TARGET_DIR'. Skipping optional CSR step."
fi

echo "Success: All files for folder [$FLAVOR] successfully sanitized and updated in AKV."