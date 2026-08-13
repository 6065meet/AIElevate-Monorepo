#!/usr/bin/env bash
# install-sql-tunnel-onprem.sh
# Production install for on-prem SQL tunnel: Envoy (local) + chisel client (reverse to AKS)
set -Eeuo pipefail

########################################
# persistent logging (stdout+stderr -> file & console)
########################################
LOG_DIR="${LOG_DIR:-/var/log/sql-tunnel}"
mkdir -p "$LOG_DIR"
TS="$(date +%Y%m%d-%H%M%S)"
LOG_FILE="${LOG_FILE:-$LOG_DIR/install-$TS.log}"
ln -snf "$LOG_FILE" "$LOG_DIR/latest.log"
exec > >(tee -a "$LOG_FILE") 2>&1
trap 'rc=$?; echo; echo "[END] exit=$rc  log=$LOG_FILE"; exit $rc' EXIT

########################################
# CONFIG
########################################
# Chisel server public endpoint (FQDN that matches your wildcard cert)
CHISEL_HOSTNAME="${CHISEL_HOSTNAME:-customer-relay.ailevate.com}"
AKS_LB_PORT="${AKS_LB_PORT:-443}"

# Chisel basic auth (must match AKS chisel-auth Secret)
CHISEL_AUTH_USER="${CHISEL_AUTH_USER:-relay}"
CHISEL_AUTH_PASS="${CHISEL_AUTH_PASS:-<64_HEX_PASSWORD>}"

# SQL server reachable from this VM
SQL_LAN_IP="${SQL_LAN_IP:-10.10.10.10}"

# Artifact locations (absolute URLs or relative to ART_BASE)
ART_BASE="${ART_BASE:-https://ailevatestore.blob.core.windows.net}"
CHISEL_BIN_URL="${CHISEL_BIN_URL:-relay/chisel_1.9.1_linux_amd64}"
ENVOY_BIN_URL="${ENVOY_BIN_URL:-relay/envoy}"
ENVOY_CFG_URL="${ENVOY_CFG_URL:-relay/envoy.yaml}"

# SAS tokens (one-for-all or per-file overrides)
SAS_ALL="${SAS_ALL:-${AZURE_BLOB_SAS:-}}"
CHISEL_BIN_SAS="${CHISEL_BIN_SAS:-$SAS_ALL}"
ENVOY_BIN_SAS="${ENVOY_BIN_SAS:-$SAS_ALL}"
ENVOY_CFG_SAS="${ENVOY_CFG_SAS:-$SAS_ALL}"

# Connection wait behavior
CONNECT_WAIT_SECONDS="${CONNECT_WAIT_SECONDS:-120}"   # wait for chisel "Connected"
EXIT_ON_CONNECT_FAIL="${EXIT_ON_CONNECT_FAIL:-0}"     # set 1 to fail install if not connected
PRINT_LOG_LINES="${PRINT_LOG_LINES:-200}"

########################################
# CONSTANTS
########################################
CHISEL_BIN="/usr/local/bin/chisel"
ENVOY_BIN="/usr/local/bin/envoy"
ENVOY_DIR="/etc/envoy"
ENVOY_CFG="$ENVOY_DIR/envoy.yaml"
CHISEL_SVC="/etc/systemd/system/chisel-sql-tunnel.service"
ENVOY_SVC="/etc/systemd/system/envoy.service"

ENVOY_USER="envoy"
ENVOY_GROUP="envoy"

LOCAL_ENVOY_LISTEN="127.0.0.1:11433"
REVERSE_BIND="0.0.0.0:15433"

RETRIES="${RETRIES:-5}"
SLEEP_BETWEEN="${SLEEP_BETWEEN:-2}"

########################################
# helpers
########################################
log()  { echo -e "\033[1;32m[INFO]\033[0m $*"; }
warn() { echo -e "\033[1;33m[WARN]\033[0m $*" >&2; }
err()  { echo -e "\033[1;31m[ERROR]\033[0m $*" >&2; exit 1; }

need_root() { [ "$(id -u)" -eq 0 ] || err "Run as root (sudo)."; }
need_cmd()  { command -v "$1" >/dev/null 2>&1 || err "Missing required command: $1"; }

retry() {
  local n=1 max="${2:-$RETRIES}" delay="${3:-$SLEEP_BETWEEN}" cmd="$1"
  until eval "$cmd"; do
    if (( n >= max )); then err "Command failed after $n attempts: $cmd"; fi
    warn "Attempt $n failed; retrying in ${delay}s..."; sleep "$delay"; n=$((n+1))
  done
}

normalize_url() {
  local u="$1"
  if [[ "$u" =~ ^https?:// ]]; then echo "$u"; return; fi
  [[ "$ART_BASE" =~ ^https?:// ]] || err "ART_BASE must be a full https:// URL when using relative artifact paths."
  u="${u#/}"
  echo "${ART_BASE%/}/$u"
}

append_sas() {
  local url="$1" sas="${2:-}"; sas="${sas#\?}"
  [ -z "$sas" ] && { echo "$url"; return; }
  [[ "$url" == *\?* ]] && echo "${url}&${sas}" || echo "${url}?${sas}"
}

download() {
  # usage: download URL DEST [mode] [owner]
  local url="$1" dest="$2" mode="${3:-}" owner="${4:-root:root}"
  local safe_url="${url%%\?*}"
  log "Downloading: $safe_url -> $dest"
  retry "curl -fSL --connect-timeout 10 --retry 3 --retry-delay 2 '$url' -o '$dest.tmp'"
  mv -f "$dest.tmp" "$dest"; chmod "${mode:-0644}" "$dest"; chown "$owner" "$dest"
}

sha256_verify() {
  local file="$1" want="${2:-}"; [ -z "$want" ] && return 0
  need_cmd sha256sum; local got; got="$(sha256sum "$file" | awk '{print $1}')"
  [ "$got" = "$want" ] || err "SHA256 mismatch for $file (got $got, want $want)"
}

system_user() {
  local user="$1" group="$2"
  getent group "$group" >/dev/null || { log "Creating group: $group"; groupadd --system "$group"; }
  id "$user" >/dev/null 2>&1 || { log "Creating user: $user"; useradd --system --gid "$group" --no-create-home --shell /usr/sbin/nologin "$user"; }
}

svc_reload_enable_start() {
  systemctl daemon-reload
  systemctl enable --now "$1"
  systemctl is-active --quiet "$1" || err "Service $1 failed to start"
}

is_gzip() {
  local magic; magic="$(od -An -t x1 -N 2 "$1" 2>/dev/null | tr -d ' \n')"
  [ "$magic" = "1f8b" ]
}

########################################
# preflight
########################################
need_root
need_cmd curl; need_cmd sed
# Ensure openssl + netcat available
if ! command -v openssl >/dev/null 2>&1 || ! command -v nc >/dev/null 2>&1; then
  apt-get update -y >/dev/null 2>&1 || true
  DEBIAN_FRONTEND=noninteractive apt-get install -y openssl netcat-openbsd >/dev/null 2>&1 || true
fi
[ "$CHISEL_HOSTNAME" = "tunnel.customer.example.com" ] && err "Set CHISEL_HOSTNAME to your tunnel FQDN."
[ "$CHISEL_AUTH_PASS" = "<64_HEX_PASSWORD>" ] && err "Set CHISEL_AUTH_PASS to the chisel password used in AKS."
[[ "$SQL_LAN_IP" =~ ^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$ ]] || warn "SQL_LAN_IP not IPv4; ensure Envoy can resolve it."

########################################
# normalize + SAS
########################################
CHISEL_BIN_URL="$(normalize_url "$CHISEL_BIN_URL")"
ENVOY_BIN_URL="$(normalize_url "$ENVOY_BIN_URL")"
ENVOY_CFG_URL="$(normalize_url "$ENVOY_CFG_URL")"

CHISEL_BIN_URL="$(append_sas "$CHISEL_BIN_URL" "$CHISEL_BIN_SAS")"
ENVOY_BIN_URL="$(append_sas "$ENVOY_BIN_URL" "$ENVOY_BIN_SAS")"
ENVOY_CFG_URL="$(append_sas "$ENVOY_CFG_URL" "$ENVOY_CFG_SAS")"

########################################
# base packages & dirs
########################################
log "Ensuring base packages"
apt-get update -y >/dev/null 2>&1 || true
DEBIAN_FRONTEND=noninteractive apt-get install -y ca-certificates >/dev/null 2>&1 || true
mkdir -p "$ENVOY_DIR"; chmod 0755 "$ENVOY_DIR"

########################################
# binaries: chisel & envoy (plain or .gz)
########################################
if [ ! -x "$CHISEL_BIN" ]; then
  TMP_CHISEL="$(mktemp)"; download "$CHISEL_BIN_URL" "$TMP_CHISEL" 0644
  [ -n "${CHISEL_BIN_SHA256:-}" ] && sha256_verify "$TMP_CHISEL" "$CHISEL_BIN_SHA256"
  if is_gzip "$TMP_CHISEL"; then
    command -v gzip >/dev/null 2>&1 || { apt-get update -y >/dev/null 2>&1 || true; DEBIAN_FRONTEND=noninteractive apt-get install -y gzip >/dev/null 2>&1 || true; }
    log "Detected gzip — decompressing chisel"
    gzip -dc "$TMP_CHISEL" > "$CHISEL_BIN"
  else
    cp -f "$TMP_CHISEL" "$CHISEL_BIN"
  fi
  chmod 0755 "$CHISEL_BIN"; rm -f "$TMP_CHISEL"
fi
"$CHISEL_BIN" -v >/dev/null 2>&1 || err "chisel binary not runnable"

if ! command -v envoy >/dev/null 2>&1; then
  [ -n "$ENVOY_BIN_URL" ] || err "Envoy not found and ENVOY_BIN_URL not set."
  download "$ENVOY_BIN_URL" "$ENVOY_BIN" 0755
fi
"$ENVOY_BIN" --version >/dev/null 2>&1 || err "envoy binary not runnable"

########################################
# Envoy config (use as-is; replace token if present)
########################################
TMP_CFG="$(mktemp)"; download "$ENVOY_CFG_URL" "$TMP_CFG" 0644
if grep -q "__SQL_LAN_IP__" "$TMP_CFG"; then
  sed "s/__SQL_LAN_IP__/${SQL_LAN_IP}/g" "$TMP_CFG" > "$ENVOY_CFG"
else
  cp -f "$TMP_CFG" "$ENVOY_CFG"
fi
rm -f "$TMP_CFG"; chmod 0644 "$ENVOY_CFG"

########################################
# users, perms, services
########################################
system_user "$ENVOY_USER" "$ENVOY_GROUP"
chown -R "$ENVOY_USER":"$ENVOY_GROUP" "$ENVOY_DIR"
chmod 0755 "$ENVOY_DIR"

log "Writing chisel systemd unit: $CHISEL_SVC"
cat >"$CHISEL_SVC" <<UNIT
[Unit]
Description=Reverse TCP tunnel to AKS for SQL (Envoy-to-Envoy)
After=network-online.target
Wants=network-online.target

[Service]
ExecStart=$CHISEL_BIN client --keepalive=10s --auth=$CHISEL_AUTH_USER:$CHISEL_AUTH_PASS https://$CHISEL_HOSTNAME:$AKS_LB_PORT R:$REVERSE_BIND:$LOCAL_ENVOY_LISTEN
Restart=always
RestartSec=3
NoNewPrivileges=true
ProtectSystem=full
ProtectHome=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
UNIT

log "Writing envoy systemd unit: $ENVOY_SVC"
cat >"$ENVOY_SVC" <<UNIT
[Unit]
Description=Envoy Proxy (on-prem SQL edge)
After=network-online.target
Wants=network-online.target

[Service]
User=$ENVOY_USER
Group=$ENVOY_GROUP
WorkingDirectory=$ENVOY_DIR
ExecStart=$ENVOY_BIN -c $ENVOY_CFG --log-level info
Restart=always
RestartSec=3
LimitNOFILE=65536
NoNewPrivileges=true
ProtectSystem=full
ProtectHome=true
PrivateTmp=true
AmbientCapabilities=
CapabilityBoundingSet=
KillSignal=SIGTERM
TimeoutStopSec=20

[Install]
WantedBy=multi-user.target
UNIT

########################################
# start services
########################################
log "Starting Envoy"
svc_reload_enable_start "envoy"

log "Envoy listener check ($LOCAL_ENVOY_LISTEN)"
retry "nc -z -w 2 ${LOCAL_ENVOY_LISTEN%%:*} ${LOCAL_ENVOY_LISTEN##*:}"

log "Outbound check to chisel server ($CHISEL_HOSTNAME:$AKS_LB_PORT)"
retry "nc -z -w 3 $CHISEL_HOSTNAME $AKS_LB_PORT"

log "Starting chisel client"
svc_reload_enable_start "chisel-sql-tunnel"

########################################
# connection wait (non-fatal by default)
########################################
log "Await chisel connection (reading journal)..."
connected=0
listen_conflict=0

for ((i=1; i<=CONNECT_WAIT_SECONDS; i++)); do
  if journalctl -u chisel-sql-tunnel -n 50 --no-pager | grep -q "client: Connected"; then
    connected=1
    log "Chisel client connected."
    break
  fi
  if journalctl -u chisel-sql-tunnel -n 50 --no-pager | grep -q "Server cannot listen on R:"; then
    listen_conflict=1
  fi
  sleep 1
done

if [ "$connected" -ne 1 ]; then
  warn "Tunnel not connected after ${CONNECT_WAIT_SECONDS}s; proceeding with install summary."

  echo
  echo "---- chisel-sql-tunnel recent logs (last ${PRINT_LOG_LINES}) ----"
  journalctl -u chisel-sql-tunnel -n "${PRINT_LOG_LINES}" --no-pager || true
  echo "-----------------------------------------------------------------"
  echo

  if [ "$listen_conflict" -eq 1 ]; then
    warn "Reverse port appears to be in use on the server."
    cat <<'TIP'
Quick server-side fixes (AKS):
  kubectl rollout restart deploy/chisel-server
  kubectl rollout status deploy/chisel-server
Then restart client:
  sudo systemctl restart chisel-sql-tunnel

If you must change the reverse port:
  - Update AKS Service 'chisel-socket' port (e.g., 15434)
  - Update sql-envoy config to target the new port
  - Set REVERSE_BIND=0.0.0.0:15434 for this installer and re-run
TIP
  fi

  cat <<'NEXT'
Other common causes:
  - DNS/SNI: Client must use the hostname (matches wildcard cert), not the IP
  - AUTH mismatch (401): AKS 'chisel-auth' must match CHISEL_AUTH_USER/PASS used here
  - Egress blocked to <FQDN>:443 from this VM
NEXT

  if [ "$EXIT_ON_CONNECT_FAIL" -eq 1 ]; then
    err "Install complete, but the tunnel did not connect within the timeout."
  fi
fi

########################################
# summary
########################################
cat <<SUMMARY

=== INSTALL COMPLETE ===

- Envoy:
  * Service: systemctl status envoy
  * Config:  $ENVOY_CFG  (SQL -> $SQL_LAN_IP:1433)
  * Listener: $LOCAL_ENVOY_LISTEN

- Chisel:
  * Service: systemctl status chisel-sql-tunnel
  * Logs:    journalctl -u chisel-sql-tunnel -n 100 --no-pager
  * Server:  https://$CHISEL_HOSTNAME:$AKS_LB_PORT
  * Reverse: $REVERSE_BIND -> $LOCAL_ENVOY_LISTEN

Log file: $LOG_FILE
Re-run this script safely at any time; it is idempotent.
SUMMARY
