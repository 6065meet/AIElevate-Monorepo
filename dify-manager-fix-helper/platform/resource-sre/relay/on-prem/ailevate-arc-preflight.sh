#!/usr/bin/env bash
# Preflight for Ailevate relay VM (Ubuntu 24.04)
# - Prompts for SQL host (port fixed 1433)
# - Verifies DNS/TLS to Arc endpoints + Storage + tunnel FQDN
# - Validates Arc IDs (subscription, rg, tenant, location) and exports them
# - If green, downloads & runs onboard-azure-arc.sh, then deletes it

set -Eeuo pipefail

ok()   { echo -e "\033[1;32m[OK]\033[0m  $*"; }
info() { echo -e "\033[1;34m[INFO]\033[0m $*"; }
fail() { echo -e "\033[1;31m[FAIL]\033[0m $*" >&2; }

need_root() { [ "$(id -u)" -eq 0 ] || { fail "Run as root (sudo)."; exit 1; } }
need_cmd()  { command -v "$1" >/dev/null 2>&1 || { fail "Missing command: $1"; exit 1; } }

# --- config loading (.env KEY=VALUE; local path or https URL) ---
CONFIG=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --config) CONFIG="$2"; shift 2;;
    *) break;;
  esac
done
[ -n "$CONFIG" ] || { echo "[FAIL] --config is required"; exit 1; }

# Resolve to a local file (download if URL)
SRC="$CONFIG"
TMP_CFG=""
if [[ "$CONFIG" =~ ^https?:// ]]; then
  command -v curl >/dev/null 2>&1 || { echo "[FAIL] curl is required to fetch remote config"; exit 1; }
  TMP_CFG="$(mktemp)"
  if ! curl -fSL --connect-timeout 10 --retry 3 --retry-delay 2 "$CONFIG" -o "$TMP_CFG"; then
    echo "[FAIL] could not download config: ${CONFIG%%\?*}"; rm -f "$TMP_CFG" 2>/dev/null || true; exit 1
  fi
  SRC="$TMP_CFG"
fi
[[ -f "$SRC" ]] || { echo "[FAIL] config not found: $SRC"; [ -n "$TMP_CFG" ] && rm -f "$TMP_CFG"; exit 1; }

# Only accept known keys to avoid accidental injection
KNOWN_KEYS=(
  CUSTOMER
  SUBSCRIPTION_ID
  RESOURCE_GROUP
  TENANT_ID
  LOCATION
  CLOUD
  STORAGE_BASE_URL
  ARC_INSTALL_PATH
  SAS_ALL
  SQL_LAN_HOST
  NON_INTERACTIVE
  ARC_INSTALL_SHA256
)

upper() { tr '[:lower:]' '[:upper:]' <<<"$1"; }

# Minimal .env parser (KEY=VALUE; ignores comments/blanks), tolerant around '=' and trims values
while IFS= read -r line || [[ -n "$line" ]]; do
  line="${line//$'\r'/}"                              # strip CR
  [[ -z "$line" || "$line" =~ ^[[:space:]]*# ]] && continue
  if [[ "$line" =~ ^[[:space:]]*([A-Za-z_][A-Za-z0-9_]*)[[:space:]]*=[[:space:]]*(.*)$ ]]; then
    key="${BASH_REMATCH[1]}"; val="${BASH_REMATCH[2]}"
    # strip surrounding quotes
    val="${val%\"}"; val="${val#\"}"
    val="${val%\'}"; val="${val#\'}"
    # trim leading/trailing whitespace
    val="$(printf '%s' "$val" | sed -e 's/^[[:space:]]\+//' -e 's/[[:space:]]\+$//')"
    key_up="$(upper "$key")"
    for k in "${KNOWN_KEYS[@]}"; do
      if [[ "$key_up" == "$k" ]]; then
        export "$k=$val"
      fi
    done
  fi
done < "$SRC"

# Clean up any temp file now (no trap needed)
[ -n "$TMP_CFG" ] && rm -f "$TMP_CFG" || true

append_sas() {
  local url="$1" sas="${2:-}"; sas="${sas#\?}"
  [ -z "$sas" ] && { echo "$url"; return; }
  [[ "$url" == *\?* ]] && echo "${url}&${sas}" || echo "${url}?${sas}"
}
host_from_url() { printf "%s" "$1" | sed -E 's~^https?://([^/]+).*$~\1~'; }
is_ipv4() { [[ "$1" =~ ^([0-9]{1,3}\.){3}[0-9]{1,3}$ ]]; }

dns_check() {
  local h="$1"
  getent hosts "$h" >/dev/null 2>&1 && { ok "DNS: $h"; return 0; }
  fail "DNS: $h"; return 1
}
tls443_check() {
  local h="$1"
  if command -v openssl >/dev/null 2>&1; then
    if timeout 7 openssl s_client -servername "$h" -connect "$h:443" -brief </dev/null 2>/dev/null \
       | grep -qE '^Protocol\s+: TLSv'; then
      ok "TLS: $h:443"; return 0
    fi
  fi
  if command -v nc >/dev/null 2>&1 && nc -z -w 5 "$h" 443 >/dev/null 2>&1; then
    ok "TCP: $h:443"; return 0
  fi
  fail "HTTPS: $h:443"; return 1
}
tcp_check() {
  local h="$1" p="$2"
  if command -v nc >/dev/null 2>&1 && nc -z -w 5 "$h" "$p" >/dev/null 2>&1; then
    ok "TCP: $h:$p"; return 0
  fi
  if command -v timeout >/dev/null 2>&1; then
    timeout 5 bash -c ">/dev/tcp/$h/$p" >/dev/null 2>&1 && { ok "TCP: $h:$p"; return 0; }
  else
    bash -c ">/dev/tcp/$h/$p" >/dev/null 2>&1 && { ok "TCP: $h:$p"; return 0; }
  fi
  fail "TCP: $h:$p"; return 1
}
sha256_verify() {
  local file="$1" want="${2:-}"; [ -z "$want" ] && return 0
  command -v sha256sum >/dev/null 2>&1 || { fail "Missing command: sha256sum"; return 1; }
  local got; got="$(sha256sum "$file" | awk '{print $1}')"
  [ "$got" = "$want" ] && ok "SHA256: $(basename "$file")" || { fail "SHA256: $(basename "$file")"; return 1; }
}

# ── Basics ─────────────────────────────────────────────────────────────────────
need_root
need_cmd curl
command -v openssl >/dev/null 2>&1 || true
command -v nc >/dev/null 2>&1 || true

# ── Required inputs (customer + storage + arc installer path) ─────────────────
CUSTOMER="${CUSTOMER:-}"; [ -n "$CUSTOMER" ] || { fail "CUSTOMER is required (e.g. acme)"; exit 1; }
STORAGE_BASE_URL="${STORAGE_BASE_URL:-}"; [ -n "$STORAGE_BASE_URL" ] || { fail "STORAGE_BASE_URL is required"; exit 1; }
ARC_INSTALL_PATH="${ARC_INSTALL_PATH:-}"; [ -n "$ARC_INSTALL_PATH" ] || { fail "ARC_INSTALL_PATH is required"; exit 1; }

# ── Required Arc IDs (accept both cases) ───────────────────────────────────────
SUBSCRIPTION_ID="${SUBSCRIPTION_ID:-${subscriptionId:-}}"
RESOURCE_GROUP="${RESOURCE_GROUP:-${resourceGroup:-}}"
TENANT_ID="${TENANT_ID:-${tenantId:-}}"
LOCATION="${LOCATION:-${location:-}}"
CLOUD="${CLOUD:-${cloud:-AzureCloud}}"

for v in SUBSCRIPTION_ID RESOURCE_GROUP TENANT_ID LOCATION; do
  [ -n "${!v}" ] || { fail "Missing required value: $v"; exit 1; }
done

# Expose for child script
export SUBSCRIPTION_ID RESOURCE_GROUP TENANT_ID LOCATION CLOUD CUSTOMER

# Fixed tunnel base domain (per your convention)
TUNNEL_FQDN="${CUSTOMER}-relay.ailevate.com"
export TUNNEL_FQDN

# Optional integrity
SAS_ALL="${SAS_ALL:-}"; ARC_INSTALL_SHA256="${ARC_INSTALL_SHA256:-}"

# Normalize base and path; build final URL and print safe preview
STORAGE_BASE_URL="${STORAGE_BASE_URL%/}"
CLEAN_PATH="${ARC_INSTALL_PATH#/}"   # remove a single leading '/'
ARC_INSTALL_URL="${STORAGE_BASE_URL}/${CLEAN_PATH}"
[ -n "$SAS_ALL" ] && ARC_INSTALL_URL="$(append_sas "$ARC_INSTALL_URL" "$SAS_ALL")"
SAFE_URL="${ARC_INSTALL_URL%%\?*}?$(printf '%s' "${ARC_INSTALL_URL#*\?}" | sed 's/sig=[^&]*/sig=REDACTED/')"
info "Fetching: ${SAFE_URL}"

STORAGE_HOST="$(host_from_url "$STORAGE_BASE_URL")"

# ── 1) SQL LAN check (fixed port 1433) ────────────────────────────────────────
SQL_LAN_HOST="${SQL_LAN_HOST:-}"
SQL_PORT=1433
NON_INTERACTIVE="${NON_INTERACTIVE:-0}"

if [ -z "$SQL_LAN_HOST" ]; then
  if [ "$NON_INTERACTIVE" = "1" ]; then
    fail "SQL_LAN_HOST not set and NON_INTERACTIVE=1"
    exit 2
  fi
  echo -n "Enter SQL Server LAN IP/hostname: "
  read -r SQL_LAN_HOST
  SQL_LAN_HOST="${SQL_LAN_HOST//[[:space:]]/}"
fi

if ! is_ipv4 "$SQL_LAN_HOST"; then
  dns_check "$SQL_LAN_HOST" || { echo; fail "Cannot resolve SQL hostname '$SQL_LAN_HOST'"; exit 2; }
fi
tcp_check "$SQL_LAN_HOST" "$SQL_PORT" || { echo; fail "SQL not reachable on $SQL_LAN_HOST:$SQL_PORT"; exit 2; }

export SQL_LAN_HOST SQL_LAN_PORT="$SQL_PORT"

# ── 2) Cloud reachability (REQUIRED only) ──────────────────────────────────────
REQUIRED_HOSTS=(
  "management.azure.com"
  "login.microsoftonline.com"
  "gbl.his.arc.azure.com"
  "$STORAGE_HOST"
  "$TUNNEL_FQDN"
)

FAILED=0
for h in "${REQUIRED_HOSTS[@]}"; do dns_check "$h" || FAILED=1; done
for h in "${REQUIRED_HOSTS[@]}"; do tls443_check "$h" || FAILED=1; done
if [ "$FAILED" -ne 0 ]; then
  echo; fail "Preflight failed. Fix DNS/443 reachability for the hosts above, then re-run."
  exit 2
fi

# ── 3) Download & run baked Azure Arc installer ───────────────────────────────
TMP="/tmp/ailevate-arc-onboard-$$.sh"
info "Downloading Azure Arc installer…"
HTTP_CODE=$(curl -sS -w "%{http_code}" -L "${ARC_INSTALL_URL}" -o "$TMP")
if [ "$HTTP_CODE" != "200" ]; then
  echo "[FAIL] HTTP $HTTP_CODE downloading: ${SAFE_URL}"
  echo "[INFO] Response headers:"
  curl -sS -D - -o /dev/null "${ARC_INSTALL_URL}" | sed 's/sig=[^&]*/sig=REDACTED/'
  rm -f "$TMP"
  exit 3
fi
chmod +x "$TMP"
[ -n "$ARC_INSTALL_SHA256" ] && sha256_verify "$TMP" "$ARC_INSTALL_SHA256" || true

info "Running Azure Arc installer…"
set +e
bash "$TMP"
rc=$?
set -e

# Always delete the fetched installer
if command -v shred >/dev/null 2>&1; then shred -u "$TMP" || rm -f "$TMP"; else rm -f "$TMP"; fi

[ $rc -eq 0 ] && ok "Azure Arc onboarding completed." || { fail "Onboarding script exited with code $rc"; exit $rc; }
