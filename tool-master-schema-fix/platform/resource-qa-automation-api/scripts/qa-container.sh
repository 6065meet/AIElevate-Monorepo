#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
REPO_ROOT="$(cd "${PROJECT_DIR}/.." && pwd)"

CONTAINER_NAME="${QA_CONTAINER_NAME:-qa-automation}"
CONTAINER_IMAGE="${QA_CONTAINER_IMAGE:-mcr.microsoft.com/playwright/python:v1.56.0-noble}"
CONTAINER_WORKDIR="/workspace/resource-qa-automation-api"
ENV_FILE="${ENV_FILE:-.env.local}"
QA_OUTPUT_FILE="${QA_OUTPUT_FILE:-qa-output.log}"
QA_CONTAINER_NETWORK="${QA_CONTAINER_NETWORK:-auto}"

# Load local credentials/settings without requiring them in the Make command.
load_env_file() {
  local env_path="${ENV_FILE}"
  if [[ "${env_path}" != /* ]]; then
    env_path="${PROJECT_DIR}/${env_path}"
  fi

  if [[ -f "${env_path}" ]]; then
    set -a
    # shellcheck disable=SC1090
    source "${env_path}"
    set +a
  fi
}

# Append a Behave -D option only when its matching environment variable is set.
add_define() {
  local -n args_ref="$1"
  local behave_key="$2"
  local env_key="$3"
  local env_value="${!env_key:-}"

  if [[ -n "${env_value}" ]]; then
    args_ref+=("-D" "${behave_key}=${env_value}")
  fi
}

# Build default Behave parameters from .env.local before caller arguments.
build_behave_args() {
  local behave_args=()

  add_define behave_args "app_url" "APP_URL"
  add_define behave_args "namespace" "NAMESPACE"
  add_define behave_args "user_account_domain" "USER_ACCOUNT_DOMAIN"
  add_define behave_args "ehr_connection_host" "EHR_CONNECTION_HOST"
  add_define behave_args "ehr_connection_port" "EHR_CONNECTION_PORT"
  add_define behave_args "ehr_connection_database" "EHR_CONNECTION_DATABASE"
  add_define behave_args "ehr_connection_username" "EHR_CONNECTION_USERNAME"
  add_define behave_args "ehr_connection_password" "EHR_CONNECTION_PASSWORD"
  add_define behave_args "smb_connection_host" "SMB_CONNECTION_HOST"
  add_define behave_args "smb_connection_port" "SMB_CONNECTION_PORT"
  add_define behave_args "smb_connection_user" "SMB_CONNECTION_USER"
  add_define behave_args "smb_connection_share" "SMB_CONNECTION_SHARE"
  add_define behave_args "smb_connection_password" "SMB_CONNECTION_PASSWORD"

  printf '%s\0' "${behave_args[@]}" "$@"
}

# Check container existence without failing callers when Docker returns 1.
container_exists() {
  docker container inspect "${CONTAINER_NAME}" >/dev/null 2>&1
}

# Check whether the reusable QA container is already running.
container_running() {
  [[ "$(docker inspect -f '{{.State.Running}}' "${CONTAINER_NAME}" 2>/dev/null || true)" == "true" ]]
}

# Resolve Docker networking without assuming host networking exists everywhere.
docker_network_args() {
  if [[ "${QA_CONTAINER_NETWORK}" == "auto" ]]; then
    if [[ "$(uname -s)" == "Linux" ]]; then
      printf '%s\0' "--network" "host"
    fi
    return
  fi

  if [[ -n "${QA_CONTAINER_NETWORK}" && "${QA_CONTAINER_NETWORK}" != "default" ]]; then
    printf '%s\0' "--network" "${QA_CONTAINER_NETWORK}"
  fi
}

# Start an existing container or create the long-lived one when missing.
ensure_container() {
  local network_args=()

  if container_running; then
    return
  fi

  if container_exists; then
    docker start "${CONTAINER_NAME}" >/dev/null
    return
  fi

  while IFS= read -r -d '' arg; do
    network_args+=("${arg}")
  done < <(docker_network_args)

  docker run -d \
    --name "${CONTAINER_NAME}" \
    "${network_args[@]}" \
    -v "${REPO_ROOT}:/workspace" \
    -w "${CONTAINER_WORKDIR}" \
    "${CONTAINER_IMAGE}" \
    sleep infinity >/dev/null
}

# Install Python and browser dependencies inside the reusable container.
install_dependencies() {
  docker exec "${CONTAINER_NAME}" bash -lc \
    "pip install -r requirements.txt && playwright install chromium"
}

# Use an interactive Docker exec only when the caller is attached to a TTY.
docker_exec() {
  local docker_tty_args=()
  if [[ -t 0 && -t 1 ]]; then
    docker_tty_args=(-it)
  fi
  docker exec "${docker_tty_args[@]}" -w "${CONTAINER_WORKDIR}" "${CONTAINER_NAME}" "$@"
}

# Run Behave in the container, forwarding all caller-provided arguments.
run_behave() {
  local behave_args=()

  load_env_file
  while IFS= read -r -d '' arg; do
    behave_args+=("${arg}")
  done < <(build_behave_args "$@")

  ensure_container
  docker_exec bash -lc '
    output_file="$1"
    shift
    mkdir -p "$(dirname "$output_file")"
    behave "$@" 2>&1 | tee "$output_file"
    exit "${PIPESTATUS[0]}"
  ' _ "${QA_OUTPUT_FILE}" "${behave_args[@]}"
}

# Open an interactive shell in the reusable container.
open_shell() {
  ensure_container
  docker_exec bash
}

# Stop and remove the reusable container when a clean setup is needed.
destroy_container() {
  if container_exists; then
    docker rm -f "${CONTAINER_NAME}" >/dev/null
  fi
}

# Print concise container state for quick diagnostics.
show_status() {
  if container_exists; then
    docker inspect -f 'Name: {{.Name}}
Image: {{.Config.Image}}
Status: {{.State.Status}}' "${CONTAINER_NAME}" | sed 's#Name: /#Name: #'
  else
    echo "Container ${CONTAINER_NAME} does not exist"
  fi
}

case "${1:-}" in
  create-container)
    ensure_container
    install_dependencies
    show_status
    ;;
  run)
    shift
    run_behave "$@"
    ;;
  enter-container | shell)
    open_shell
    ;;
  status)
    show_status
    ;;
  destroy-container | destroy)
    destroy_container
    ;;
  *)
    echo "Usage: $0 {create-container|run|enter-container|status|destroy-container} [behave args...]"
    exit 2
    ;;
esac
