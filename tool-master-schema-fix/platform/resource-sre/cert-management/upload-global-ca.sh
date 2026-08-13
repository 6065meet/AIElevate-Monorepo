#!/usr/bin/env bash

# ==============================================================================
# PREREQUISITES:
# 1. The Azure CLI (az) must be installed on your machine.
# 2. You must be authenticated. Run 'az login' before executing this script.
# 3. You must have Key Vault Secrets Officer RBAC role assigned
# 4. You must have valid DigiCertCA.crt next to this script
# ==============================================================================

set -e

# Hardcoded Configuration
AKV_NAME="ailevate-sre-certs"
SUBSCRIPTION="SRE Sub"
CA_FILE="DigiCertCA.crt"
SECRET_NAME="global-digicert-ca-crt"

# Check if the file exists locally
if [ ! -f "$CA_FILE" ]; then
    echo "Error: Required file '$CA_FILE' not found in current directory."
    exit 1
fi

echo "Setting active Azure Subscription to: $SUBSCRIPTION..."
az account set --subscription "$SUBSCRIPTION"

echo "Extracting expiration date from $CA_FILE..."
RAW_DATE=$(openssl x509 -enddate -noout -in "$CA_FILE" | cut -d= -f2)

# Normalize spaces and parse to ISO 8601 format
EXPIRES_ISO=$(python3 -c "from datetime import datetime; import sys; raw=sys.argv[1].strip(); print(datetime.strptime(' '.join(raw.split()), '%b %d %H:%M:%S %Y %Z').strftime('%Y-%m-%dT%H:%M:%SZ'))" "$RAW_DATE")

echo "Uploading $CA_FILE to AKV [$AKV_NAME] with expiration $EXPIRES_ISO..."
az keyvault secret set \
  --vault-name "$AKV_NAME" \
  --name "$SECRET_NAME" \
  --file "$CA_FILE" \
  --expires "$EXPIRES_ISO" \
  --output none

echo "Success: Global CA certificate successfully uploaded."