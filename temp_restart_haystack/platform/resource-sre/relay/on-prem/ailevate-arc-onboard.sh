#!/usr/bin/env bash
# ailevate-arc-onboard.sh
# Device-login only Azure Arc onboarding (idempotent, verbose, operator-friendly).
# - Works across azcmagent versions (no --display-name; uses --resource-name if supported).
# - Robust connection detection via JSON (fallback to text).

set -Eeuo pipefail

# ── Logging ────────────────────────────────────────────────────────────────────
LOG_DIR="/var/log/ailevate-arc"
mkdir -p "$LOG_DIR"
ts="$(date +%Y%m%d-%H%M%S)"
LOG_FILE="$LOG_DIR/onboard-$ts.log"
ln -snf "$LOG_FILE" "$LOG_DIR/latest.log"
exec > >(tee -a "$LOG_FILE") 2>&1
trap 'rc=$?; echo; echo "[END] exit=$rc  log=$LOG_FILE"; exit $rc' EXIT

ok()   { echo -e "\033[1;32m[OK]\033[0m  $*"; }
info() { echo -e "\033[1;34m[INFO]\033[0m $*"; }
warn() { echo -e "\033[1;33m[WARN]\033[0m $*"; }
fail() { echo -e "\033[1;31m[FAIL]\033[0m $*" >&2; }

need_root() { [ "$(id -u)" -eq 0 ] || { fail "Run as root (sudo)."; exit 1; } }
need_cmd()  { command -v "$1" >/dev/null 2>&1 || { fail "Missing command: $1"; exit 1; } }

# Connection detector that works with old/new agents
is_connected() {
  # Prefer JSON if available
  if azcmagent show -j 2>/dev/null | grep -qi '"connected"[[:space:]]*:[[:space:]]*true'; then
    return 0
  fi
  # Fallback to text variants
  azcmagent show 2>/dev/null | grep -qiE '^(Connected[[:space:]]*:[[:space:]]*Yes|Agent Status[[:space:]]*:[[:space:]]*Connected)'
}

print_brief_status() {
  # Print a concise, human-friendly summary to avoid confusion
  echo "---- Azure Arc status (brief) ----"
  if azcmagent show -j >/dev/null 2>&1; then
    # JSON present: extract a few key fields (best-effort with grep/awk)
    azcmagent show -j | tr -d '\r' | awk '
      /"connected":/      { gsub(/[",]/,""); printf "Connected           : %s\n", $2 }
      /"subscriptionId":/ { gsub(/[",]/,""); printf "Subscription        : %s\n", $2 }
      /"resourceGroup":/  { gsub(/[",]/,""); printf "Resource Group      : %s\n", $2 }
      /"location":/       { gsub(/[",]/,""); printf "Location            : %s\n", $2 }
    ' || true
  else
    # Text output: pull common lines if present
    azcmagent show 2>/dev/null | grep -E '^(Agent Status|Resource Group|Location|Portal Page)' || true
  fi
  echo "----------------------------------"
}

# ── Inputs (both cases supported) ─────────────────────────────────────────────
SUBSCRIPTION_ID="${SUBSCRIPTION_ID:-${subscriptionId:-}}"
RESOURCE_GROUP="${RESOURCE_GROUP:-${resourceGroup:-}}"
TENANT_ID="${TENANT_ID:-${tenantId:-}}"
LOCATION="${LOCATION:-${location:-}}"
CLOUD="${CLOUD:-${cloud:-AzureCloud}}"

CUSTOMER="${CUSTOMER:-${customer:-}}"
[ -n "$CUSTOMER" ] || { fail "CUSTOMER is required"; exit 2; }

# Friendly name (used if --resource-name is supported; else Arc defaults to hostname)
DISPLAY_NAME="${DISPLAY_NAME:-${displayName:-$(hostname -f || hostname)}}"

# Tags: customer-aware + optional SQL hints passed by preflight (if any)
TAGS_DEFAULT="platform=${CUSTOMER}-prod,ailevate.role=relay,ailevate.customer=${CUSTOMER},ArcSQLServerExtensionDeployment=Disabled"
SQL_TAGS=""
[ -n "${SQL_LAN_HOST:-}" ] && SQL_TAGS+=",sql.host=${SQL_LAN_HOST}"
[ -n "${SQL_LAN_PORT:-}" ] && SQL_TAGS+=",sql.port=${SQL_LAN_PORT}"
TAGS="${TAGS:-${tags:-$TAGS_DEFAULT$SQL_TAGS}}"

# Correlation ID (optional; auto-generated if not provided)
CORRELATION_ID="${CORRELATION_ID:-${correlationId:-}}"
if [ -z "$CORRELATION_ID" ]; then
  if command -v uuidgen >/dev/null 2>&1; then CORRELATION_ID="$(uuidgen)"
  else CORRELATION_ID="$(openssl rand -hex 16 2>/dev/null || echo "corr-$(date +%s)")"
  fi
fi

# ── Validate required ─────────────────────────────────────────────────────────
need_root
need_cmd bash
need_cmd tee

for v in SUBSCRIPTION_ID RESOURCE_GROUP TENANT_ID LOCATION; do
  [ -n "${!v}" ] || { fail "Missing required value: $v"; exit 2; }
done

info "Parameters:"
echo "  Subscription : $SUBSCRIPTION_ID"
echo "  ResourceGroup: $RESOURCE_GROUP"
echo "  Tenant       : $TENANT_ID"
echo "  Location     : $LOCATION"
echo "  Cloud        : $CLOUD"
echo "  Customer     : $CUSTOMER"
echo "  ResourceName : $DISPLAY_NAME"
echo "  Correlation  : $CORRELATION_ID"
echo "  Tags         : $TAGS"

# ── Install / Update azcmagent ────────────────────────────────────────────────
AGENT_URL="https://gbl.his.arc.azure.com/azcmagent-linux"
INSTALL_SH="/tmp/install_linux_azcmagent.sh"
[ -f "$INSTALL_SH" ] && rm -f "$INSTALL_SH"

if command -v curl >/dev/null 2>&1; then
  info "Downloading azcmagent installer…"
  curl -fSL --connect-timeout 10 --retry 3 --retry-delay 2 "$AGENT_URL" -o "$INSTALL_SH"
elif command -v wget >/dev/null 2>&1; then
  info "Downloading azcmagent installer (wget)…"
  wget -q "$AGENT_URL" -O "$INSTALL_SH"
else
  fail "Neither curl nor wget found"; exit 3
fi
chmod +x "$INSTALL_SH"

info "Running azcmagent installer…"
bash "$INSTALL_SH"
sleep 2

if ! command -v azcmagent >/dev/null 2>&1; then
  fail "azcmagent not found after install"
  exit 4
fi
ok "azcmagent installed: $(azcmagent version || true)"

# ── Already connected? ────────────────────────────────────────────────────────
if is_connected; then
  ok "Already connected to Azure Arc. Skipping connect."
  print_brief_status
  exit 0
fi

# ── Connect (device code) ─────────────────────────────────────────────────────
CONNECT_ARGS=(
  --resource-group   "$RESOURCE_GROUP"
  --tenant-id        "$TENANT_ID"
  --location         "$LOCATION"
  --subscription-id  "$SUBSCRIPTION_ID"
  --cloud            "$CLOUD"
  --tags             "$TAGS"
  --correlation-id   "$CORRELATION_ID"
  -c  # --use-device-code (force device login)
)

# Use a friendly resource name if supported by this azcmagent build
if azcmagent connect -h 2>&1 | grep -q -- '--resource-name'; then
  CONNECT_ARGS+=( --resource-name "$DISPLAY_NAME" )
fi

info "Connecting to Azure Arc (device login)…"
azcmagent connect "${CONNECT_ARGS[@]}"

# ── Verify & summarize ────────────────────────────────────────────────────────
sleep 2
if is_connected; then
  ok "Azure Arc connection established."
  print_brief_status
  exit 0
else
  fail "Azure Arc connection not confirmed by 'azcmagent show'. Full output follows:"
  azcmagent show || true
  exit 5
fi
