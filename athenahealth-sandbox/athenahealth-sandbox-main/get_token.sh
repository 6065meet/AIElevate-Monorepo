#!/usr/bin/env bash
#
# get_token.sh — fetch (and cache) an athenahealth 2-legged OAuth access token.
#
# Reads CLIENT_ID and SECRET from .env (next to this script) and requests a
# client_credentials token from the athenahealth token endpoint. Tokens are
# cached and reused until shortly before they expire, so repeated calls don't
# re-hit the rate-limited token endpoint.
#
# Caching (checked in this order):
#   1. Env-var cache: if $ATHENA_ACCESS_TOKEN is set and not past
#      $ATHENA_TOKEN_EXPIRES_AT (epoch seconds), it is reused with no network
#      call. A child process cannot set env vars in your shell, so populate
#      them once with the --export mode below.
#   2. File cache: a per-scope cache file (chmod 600) next to this script,
#      reused while still valid. Works across plain $(...) invocations.
#   3. Otherwise a fresh token is requested and both caches (file) are updated.
#
# Usage:
#   TOKEN=$(./get_token.sh)              # print a (cached) access token
#   ./get_token.sh [scope]              # use a specific scope
#   eval "$(./get_token.sh --export)"   # set ATHENA_ACCESS_TOKEN + _EXPIRES_AT
#                                       # in the CURRENT shell, then reuse it
#   ./get_token.sh --force              # ignore caches, force a fresh token
#
# Env overrides:
#   ATHENA_TOKEN_URL          token endpoint (default: preview/sandbox)
#   ATHENA_SCOPE              default scope if none passed as an argument
#   ATHENA_TOKEN_CACHE        cache file path (default: .token_cache next to script)
#   ATHENA_ACCESS_TOKEN       pre-set token (env-var cache)
#   ATHENA_TOKEN_EXPIRES_AT   expiry of ATHENA_ACCESS_TOKEN, epoch seconds
#
# For production set:
#   ATHENA_TOKEN_URL=https://api.platform.athenahealth.com/oauth2/v1/token

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# How many seconds before actual expiry we treat a token as stale.
EXPIRY_MARGIN=60

# --- parse args ---------------------------------------------------------------
EXPORT_MODE=0
FORCE=0
SCOPE_ARG=""
for arg in "$@"; do
  case "$arg" in
    -e|--export) EXPORT_MODE=1 ;;
    -f|--force)  FORCE=1 ;;
    -h|--help)   sed -n '2,40p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; exit 0 ;;
    -*)          echo "error: unknown option: $arg" >&2; exit 2 ;;
    *)           SCOPE_ARG="$arg" ;;
  esac
done

TOKEN_URL="${ATHENA_TOKEN_URL:-https://api.preview.platform.athenahealth.com/oauth2/v1/token}"
SCOPE="${SCOPE_ARG:-${ATHENA_SCOPE:-athena/service/Athenanet.MDP.*}}"
CACHE_FILE="${ATHENA_TOKEN_CACHE:-$SCRIPT_DIR/.token_cache}"

now() { date +%s; }

# Emit the result in the requested format, then exit.
#   $1 = token, $2 = expires_at (epoch seconds)
emit() {
  local token="$1" expires_at="$2"
  if [[ "$EXPORT_MODE" == "1" ]]; then
    printf 'export ATHENA_ACCESS_TOKEN=%q\n' "$token"
    printf 'export ATHENA_TOKEN_EXPIRES_AT=%q\n' "$expires_at"
  else
    printf '%s\n' "$token"
  fi
  exit 0
}

# --- 1. env-var cache ---------------------------------------------------------
if [[ "$FORCE" != "1" && -n "${ATHENA_ACCESS_TOKEN:-}" ]]; then
  exp="${ATHENA_TOKEN_EXPIRES_AT:-0}"
  if [[ "$exp" -eq 0 || "$exp" -gt "$(( $(now) + EXPIRY_MARGIN ))" ]]; then
    emit "$ATHENA_ACCESS_TOKEN" "$exp"
  fi
fi

# --- 2. file cache ------------------------------------------------------------
# Cache format (3 lines): scope / expires_at(epoch) / token
if [[ "$FORCE" != "1" && -f "$CACHE_FILE" ]]; then
  c_scope="$(sed -n '1p' "$CACHE_FILE")"
  c_exp="$(sed -n '2p' "$CACHE_FILE")"
  c_token="$(sed -n '3p' "$CACHE_FILE")"
  if [[ "$c_scope" == "$SCOPE" && -n "$c_token" && "${c_exp:-0}" =~ ^[0-9]+$ \
        && "$c_exp" -gt "$(( $(now) + EXPIRY_MARGIN ))" ]]; then
    emit "$c_token" "$c_exp"
  fi
fi

# --- 3. fetch a fresh token ---------------------------------------------------
if [[ ! -f "$SCRIPT_DIR/.env" ]]; then
  echo "error: $SCRIPT_DIR/.env not found" >&2
  exit 1
fi
set -a
# shellcheck disable=SC1091
. "$SCRIPT_DIR/.env"
set +a

: "${CLIENT_ID:?error: CLIENT_ID not set in .env}"
: "${SECRET:?error: SECRET not set in .env}"

issued_at="$(now)"
response="$(curl -s -w $'\n%{http_code}' -X POST "$TOKEN_URL" \
  -u "$CLIENT_ID:$SECRET" \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "grant_type=client_credentials" \
  --data-urlencode "scope=$SCOPE")"

status="${response##*$'\n'}"
body="${response%$'\n'*}"

if [[ "$status" != "200" ]]; then
  echo "error: token request failed (HTTP $status)" >&2
  echo "$body" >&2
  exit 1
fi

token="$(printf '%s' "$body" | sed -E 's/.*"access_token"[[:space:]]*:[[:space:]]*"([^"]+)".*/\1/')"
expires_in="$(printf '%s' "$body" | sed -E 's/.*"expires_in"[[:space:]]*:[[:space:]]*([0-9]+).*/\1/')"

if [[ -z "$token" || "$token" == "$body" ]]; then
  echo "error: could not parse access_token from response" >&2
  echo "$body" >&2
  exit 1
fi
[[ "$expires_in" =~ ^[0-9]+$ ]] || expires_in=3600

expires_at=$(( issued_at + expires_in ))

# Write the file cache atomically with restrictive perms (holds a bearer token).
tmp="$(mktemp "${CACHE_FILE}.XXXXXX")"
printf '%s\n%s\n%s\n' "$SCOPE" "$expires_at" "$token" > "$tmp"
chmod 600 "$tmp"
mv -f "$tmp" "$CACHE_FILE"

emit "$token" "$expires_at"
