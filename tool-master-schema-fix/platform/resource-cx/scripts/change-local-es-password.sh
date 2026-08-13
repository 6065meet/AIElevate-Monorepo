#!/usr/bin/env bash

####################
## Script to change the password of the 'elastic' user in a local Elasticsearch instance
## Used to trigger the Onboarding flow in the local environment.
####################

set -euo pipefail

# Default Elasticsearch endpoint (override with ES_URL env var if needed)
ES_URL="${ES_URL:-http://localhost:9200}"
ALLOW_PORT_FORWARDED_ES="${ALLOW_PORT_FORWARDED_ES:-false}"

extract_host_port() {
	local url="$1"
	local scheme hostport host port

	scheme="${url%%://*}"
	hostport="${url#*://}"
	hostport="${hostport%%/*}"
	hostport="${hostport##*@}"

	host="${hostport%%:*}"
	if [ "$host" = "$hostport" ]; then
		if [ "$scheme" = "https" ]; then
			port="443"
		else
			port="80"
		fi
	else
		port="${hostport##*:}"
	fi

	printf '%s %s' "$host" "$port"
}

has_kubectl_port_forward_listener() {
	local port="$1"
	local pids pid cmd

	# lsof is available on macOS and most Linux distributions.
	pids="$(lsof -nP -iTCP:"$port" -sTCP:LISTEN -t 2>/dev/null || true)"
	[ -z "$pids" ] && return 1

	for pid in $pids; do
		cmd="$(ps -p "$pid" -o command= 2>/dev/null || true)"
		if printf '%s' "$cmd" | grep -Eiq 'kubectl[[:space:]].*port-forward|port-forward.*kubectl'; then
			return 0
		fi
	done

	return 1
}

read -r es_host es_port <<< "$(extract_host_port "$ES_URL")"
if [ "$ALLOW_PORT_FORWARDED_ES" != "true" ] && [ "$ALLOW_PORT_FORWARDED_ES" != "1" ]; then
	if [ "$es_host" = "localhost" ] || [ "$es_host" = "127.0.0.1" ]; then
		if has_kubectl_port_forward_listener "$es_port"; then
			echo "Refusing to run: $ES_URL appears to be served by kubectl port-forward." >&2
			echo "Set ALLOW_PORT_FORWARDED_ES=true to bypass this safety check intentionally." >&2
			exit 1
		fi
	fi
fi

prompt_hidden() {
	local prompt_message="$1"
	local value

	read -r -s -p "$prompt_message" value
	echo
	printf '%s' "$value"
}

old_password="$(prompt_hidden "Current elastic password: ")"
if [ -z "$old_password" ]; then
	echo "Current password cannot be empty." >&2
	exit 1
fi

new_password="$(prompt_hidden "New elastic password: ")"
if [ -z "$new_password" ]; then
	echo "New password cannot be empty." >&2
	exit 1
fi

confirm_password="$(prompt_hidden "Confirm new password: ")"
if [ "$new_password" != "$confirm_password" ]; then
	echo "New password confirmation does not match." >&2
	exit 1
fi

# Build Basic auth in a way that works on Linux/macOS base64 implementations.
auth_header="$(printf 'elastic:%s' "$old_password" | base64 | tr -d '\n')"

echo "Updating Elasticsearch password at $ES_URL ..."

http_code="$(
	curl --silent --show-error --output /tmp/es-change-password-response.$$ --write-out '%{http_code}' \
		--request POST \
		--url "$ES_URL/_security/user/elastic/_password" \
		--header "Authorization: Basic $auth_header" \
		--header 'Content-Type: application/json' \
		--data "{\"password\":\"$new_password\"}"
)"

if [ "$http_code" -ge 200 ] && [ "$http_code" -lt 300 ]; then
	rm -f /tmp/es-change-password-response.$$ >/dev/null 2>&1 || true
	echo "Password updated successfully."
	exit 0
fi

echo "Failed to update password (HTTP $http_code)." >&2
if [ -s /tmp/es-change-password-response.$$ ]; then
	echo "Response:" >&2
	cat /tmp/es-change-password-response.$$ >&2
fi
rm -f /tmp/es-change-password-response.$$ >/dev/null 2>&1 || true
exit 1
