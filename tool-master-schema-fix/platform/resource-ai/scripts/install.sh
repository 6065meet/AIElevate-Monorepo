#!/usr/bin/env bash
set -euo pipefail  # Exit on error, undefined var is an error, and fail in pipes

######
# Script to install Python dependencies in a Poetry workspace
# Use this each time you clone the repository, pull changes or change branch.
#
# Installs dependencies for:
#   - All service-ai-* projects
#   - All library-python-common/* projects
#
# Usage
# ./resource-ai/install.sh
######

# Maximum number of parallel jobs (adjust based on system resources)
MAX_PARALLEL_JOBS=4

# Get the workspace root directory (parent of resource-ai)
# Since script is in resource-ai/scripts/, we need to go up 2 levels
WORKSPACE_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

# Prevent Poetry/keyring hangs in headless shells (can be overridden by env).
export PYTHON_KEYRING_BACKEND="${PYTHON_KEYRING_BACKEND:-keyring.backends.null.Keyring}"
export POETRY_VIRTUALENVS_IN_PROJECT="${POETRY_VIRTUALENVS_IN_PROJECT:-true}"

# Helper function to get relative path from workspace root
get_relative_path() {
  local full_path="$1"
  local relative_path="${full_path#$WORKSPACE_ROOT/}"

  # If the path is the workspace root itself, show it as "."
  if [ "$relative_path" = "$full_path" ] && [ "$full_path" = "$WORKSPACE_ROOT" ]; then
    echo "."
  else
    echo "$relative_path"
  fi
}

# ---------- Helpers ----------

# Cleanup handler: terminate remaining child jobs and release lock.
cleanup_on_exit() {
  local exit_code=$?
  local child_pids

  child_pids="$(jobs -pr || true)"
  if [ -n "$child_pids" ]; then
    kill $child_pids 2>/dev/null || true
    wait $child_pids 2>/dev/null || true
  fi

  return "$exit_code"
}

cleanup_stale_poetry_processes() {
  local ps_lines
  local cleaned_any=false

  ps_lines="$(ps -eo pid=,ppid=,stat=,args= 2>/dev/null || true)"
  if [ -z "$ps_lines" ]; then
    return 0
  fi

  while IFS= read -r line; do
    [ -z "$line" ] && continue

    local pid ppid stat cmd
    pid="$(echo "$line" | awk '{print $1}')"
    ppid="$(echo "$line" | awk '{print $2}')"
    stat="$(echo "$line" | awk '{print $3}')"
    cmd="$(echo "$line" | awk '{$1=""; $2=""; $3=""; sub(/^ +/, ""); print}')"

    [[ "$cmd" == *"/poetry"* ]] || continue
    [[ "$cmd" == *" install "* || "$cmd" == *" lock "* || "$cmd" == *" add "* ]] || continue

    # Best-effort cleanup for orphaned Poetry processes from previously interrupted runs.
    if [ "$ppid" -eq 1 ] 2>/dev/null; then
      if kill "$pid" 2>/dev/null; then
        cleaned_any=true
        echo "🧹 Cleaned orphan Poetry process (PID: $pid)"
      fi
      continue
    fi

    # Zombie processes cannot be killed directly; try to nudge parent only if it's this installer.
    if [[ "$stat" == *"Z"* ]]; then
      local parent_cmd
      parent_cmd="$(ps -p "$ppid" -o command= 2>/dev/null || true)"
      if [[ "$parent_cmd" == *"scripts/install.sh"* ]]; then
        kill "$ppid" 2>/dev/null || true
        cleaned_any=true
        echo "🧹 Cleaned zombie Poetry parent process (PPID: $ppid)"
      fi
    fi
  done <<< "$ps_lines"

  if [ "$cleaned_any" = true ]; then
    echo "✅ Stale Poetry process cleanup complete"
    echo ""
  fi
}

# Find root Python project directories only (exclude nested subdirectories).
# Root projects include:
#   - service-ai-*
#   - library-python-common/*
find_python_project_dirs() {
  {
    find "$WORKSPACE_ROOT" -maxdepth 2 -type f -path "$WORKSPACE_ROOT/service-ai-*/pyproject.toml" -print
    find "$WORKSPACE_ROOT" -maxdepth 3 -type f -path "$WORKSPACE_ROOT/library-python-common/*/pyproject.toml" -print
  } | grep -v '/{{cookiecutter\.' \
    | sed 's|/pyproject.toml||' \
    | sort -u
}

# Wait for any background PID in the `pids` array to finish (portable, incl. macOS Bash 3.2)
# Returns non-zero if the finished job failed.
wait_for_any_pid() {
  local i
  local pid

  while true; do
    for i in "${!pids[@]}"; do
      pid="${pids[$i]}"
      if ! kill -0 "$pid" 2>/dev/null; then
        if ! wait "$pid"; then
          unset 'pids[i]'
          pids=("${pids[@]}")
          return 1
        fi
        unset 'pids[i]'
        pids=("${pids[@]}")
        return 0
      fi
    done
    sleep 0.2
  done
}

# Check if poetry is available
check_poetry_installed() {
  if ! command -v poetry >/dev/null 2>&1; then
    echo "❌ Poetry is not installed or not in PATH"
    echo "👉 Please install Poetry first: https://python-poetry.org/docs/#installation"
    exit 1
  fi

  local poetry_version
  poetry_version="$(poetry --version 2>/dev/null | cut -d' ' -f3)"
  echo "✅ Poetry found: version $poetry_version"
}

ensure_compatible_python_for_project() {
  local project_label="$1"
  local python_bin
  local candidate_path
  local seen_paths="|"
  local candidates=()

  if [ -n "${POETRY_PYTHON_BIN:-}" ]; then
    candidates+=("$POETRY_PYTHON_BIN")
  fi

  candidates+=("python3" "python")

  for python_bin in python3.14 python3.13 python3.12 python3.11 python3.10 python3.9 python3.8; do
    candidates+=("$python_bin")
  done

  for python_bin in "${candidates[@]}"; do
    candidate_path="$(command -v "$python_bin" 2>/dev/null || true)"
    [ -n "$candidate_path" ] || continue

    if [[ "$seen_paths" == *"|$candidate_path|"* ]]; then
      continue
    fi
    seen_paths+="$candidate_path|"

    if poetry env use "$candidate_path" >/dev/null 2>&1; then
      local version
      version="$($candidate_path -c 'import sys; print("{}.{}.{}".format(sys.version_info.major, sys.version_info.minor, sys.version_info.micro))' 2>/dev/null || echo "unknown")"
      echo "✅ Using Python $version ($candidate_path) for $project_label"
      return 0
    fi
  done

  return 1
}

# Verify Poetry lockfiles consistency
verify_poetry_lockfiles() {
  echo "🔎 Checking Poetry lockfile consistency..."

  local python_dirs
  python_dirs="$(find_python_project_dirs)"

  if [ -z "$python_dirs" ]; then
    echo "ℹ️  No Python projects found"
    return 0
  fi

  local lockfile_issues=false

  while IFS= read -r dir; do
    [ -z "$dir" ] && continue

    if [ -f "$dir/pyproject.toml" ]; then
      if [ ! -f "$dir/poetry.lock" ]; then
        echo "⚠️  $(get_relative_path "$dir") has pyproject.toml but no poetry.lock"
        echo "   This will be resolved during installation."
      else
        # Check if lockfile is up to date with pyproject.toml
        if [ "$dir/pyproject.toml" -nt "$dir/poetry.lock" ]; then
          echo "⚠️  $(get_relative_path "$dir") pyproject.toml is newer than poetry.lock"
          echo "   Dependencies may need to be updated."
          lockfile_issues=true
        fi
      fi
    fi
  done <<< "$python_dirs"

  if [ "$lockfile_issues" = false ]; then
    echo "✅ Poetry lockfiles look consistent"
  fi
}

# ---------- Install dependencies ----------

install_python_dependencies() {
  echo "🐍 Installing Python dependencies..."
  echo ""

  check_poetry_installed
  echo ""

  PYTHON_DIRS="$(find_python_project_dirs)"
  if [ -z "$PYTHON_DIRS" ]; then
    echo "❌ No Python projects with pyproject.toml found in the workspace"
    exit 1
  fi

  echo "🔍 Found Python projects:"
  echo "$PYTHON_DIRS" | while IFS= read -r dir; do
    [ -z "$dir" ] && continue
    echo "  - $(get_relative_path "$dir")"
  done
  echo ""

  # Pre-install: verify lockfiles
  verify_poetry_lockfiles
  echo ""

  echo "🚀 Installing dependencies with Poetry (max $MAX_PARALLEL_JOBS parallel jobs)..."

  pids=()
  local install_failed=false
  while IFS= read -r dir; do
    [ -z "$dir" ] && continue
    if [ -f "$dir/pyproject.toml" ]; then
      if [ ${#pids[@]} -ge $MAX_PARALLEL_JOBS ]; then
        if ! wait_for_any_pid; then
          install_failed=true
        fi
      fi

      (
        echo "📁 Processing: $(get_relative_path "$dir")"
        cd "$dir"

        echo "🧹 Removing local virtual environment in $(get_relative_path "$dir")/.venv"
        rm -rf .venv

        if ! ensure_compatible_python_for_project "$(get_relative_path "$dir")"; then
          echo "❌ No compatible Python interpreter found for $(get_relative_path "$dir")" >&2
          exit 1
        fi

        # Use poetry install with --no-interaction to avoid prompts
        if poetry -q install --no-interaction; then
          echo "✅ Dependencies installed in $(get_relative_path "$dir")"
        else
          echo "⚠️  First install attempt failed in $(get_relative_path "$dir"), trying poetry lock..." >&2

          # Try poetry lock to regenerate the lock file
          if poetry -q lock --no-interaction; then
            echo "🔄 Lock file updated, retrying install in $(get_relative_path "$dir")..." >&2

            # Retry poetry install
            if poetry -q install --no-interaction; then
              echo "✅ Dependencies installed in $(get_relative_path "$dir") after lock update"
            else
              echo "❌ Failed to install dependencies in $(get_relative_path "$dir") even after lock update" >&2
              exit 1
            fi
          else
            echo "❌ Failed to update lock file in $(get_relative_path "$dir")" >&2
            exit 1
          fi
        fi
      ) &
      pids+=($!)
    else
      echo "⚠️  Skipping $(get_relative_path "$dir") - pyproject.toml not found"
    fi
  done <<< "$PYTHON_DIRS"

  while [ ${#pids[@]} -gt 0 ]; do
    if ! wait_for_any_pid; then
      install_failed=true
    fi
  done

  if [ "$install_failed" = true ]; then
    echo "❌ Some dependency installations failed!"
    exit 1
  fi

  echo "✅ All Python dependencies installed"
}

# ---------- Install debugpy as dev dependency ----------

install_debugpy() {
  echo "🐛 Adding debugpy as a dev dependency to all Python projects..."
  echo ""

  PYTHON_DIRS="$(find_python_project_dirs)"
  if [ -z "$PYTHON_DIRS" ]; then
    echo "⚠️  No Python projects found, skipping debugpy install"
    return 0
  fi

  pids=()
  while IFS= read -r dir; do
    [ -z "$dir" ] && continue
    if [ -f "$dir/pyproject.toml" ]; then
      if [ ${#pids[@]} -ge $MAX_PARALLEL_JOBS ]; then
        wait_for_any_pid || true
      fi

      # Only install debugpy for services, not libraries
      local dir_name
      dir_name="$(basename "$dir")"
      if [[ "$dir_name" != service-* ]]; then
        continue
      fi

      (
        cd "$dir"
        if poetry -q add --group dev debugpy --no-interaction; then
          echo "✅ debugpy added to $(get_relative_path "$dir")"
        else
          echo "⚠️  Failed to add debugpy in $(get_relative_path "$dir")"
        fi
      ) &
      pids+=($!)
    fi
  done <<< "$PYTHON_DIRS"

  while [ ${#pids[@]} -gt 0 ]; do
    wait_for_any_pid || true
  done

  echo "✅ debugpy setup complete"
}

# ---------- Generate ES mappings ----------

generate_es_mappings() {
  if [ ! -f "$WORKSPACE_ROOT/resource-ai/scripts/generate_es_mappings.sh" ]; then
    echo "⚠️  Mapping generation script not found at $(get_relative_path "$WORKSPACE_ROOT/resource-ai/scripts/generate_es_mappings.sh")"
    return 0
  fi

  echo "🗺️  Generating Elasticsearch mappings in AI services..."
  echo ""

  # Call the generate_es_mappings.sh script and fail if it errors
  if (cd "$WORKSPACE_ROOT" && ./resource-ai/scripts/generate_es_mappings.sh); then
    echo "✅ Mapping generation complete"
  else
    echo "❌ Mapping generation failed"
    return 1
  fi
}

# ---------- Bootstrap Pydantic generator ----------

bootstrap_pydantic_generator_dependencies() {
  local generator_dir="$WORKSPACE_ROOT/library-python-common/library_ai_pydantic_model_generator"

  if [ ! -f "$generator_dir/pyproject.toml" ]; then
    echo "⚠️  Pydantic model generator project not found at $(get_relative_path "$generator_dir")"
    return 0
  fi

  echo "🧰 Bootstrapping shared Pydantic model generator dependencies..."
  echo ""

  (
    cd "$generator_dir"

    echo "📁 Processing: $(get_relative_path "$generator_dir")"
    echo "🧹 Removing local virtual environment in $(get_relative_path "$generator_dir")/.venv"
    rm -rf .venv

    if ! ensure_compatible_python_for_project "$(get_relative_path "$generator_dir")"; then
      echo "❌ No compatible Python interpreter found for $(get_relative_path "$generator_dir")" >&2
      exit 1
    fi

    if poetry -q install --no-interaction; then
      echo "✅ Pydantic model generator dependencies installed"
    else
      echo "⚠️  First install attempt failed in $(get_relative_path "$generator_dir"), trying poetry lock..." >&2

      if poetry -q lock --no-interaction; then
        echo "🔄 Lock file updated, retrying install in $(get_relative_path "$generator_dir")..." >&2

        if poetry -q install --no-interaction; then
          echo "✅ Pydantic model generator dependencies installed after lock update"
        else
          echo "❌ Failed to install Pydantic model generator dependencies even after lock update" >&2
          exit 1
        fi
      else
        echo "❌ Failed to update lock file in $(get_relative_path "$generator_dir")" >&2
        exit 1
      fi
    fi
  )
}

# ---------- Generate Pydantic models ----------

generate_pydantic_models() {
  local script_path="$WORKSPACE_ROOT/resource-ai/scripts/generate_pydantic_models.sh"

  if [ ! -f "$script_path" ]; then
    echo "⚠️  Pydantic model generation script not found at $(get_relative_path "$script_path")"
    return 0
  fi

  echo "🏗️  Generating shared Pydantic models..."
  echo ""

  # Call the generate_pydantic_models.sh script, but don't fail if it errors
  if bash "$script_path"; then
    echo "✅ Pydantic model generation complete"
  else
    echo "⚠️  Some Pydantic model generations failed (continuing...)"
  fi
}

# ---------- Main ----------

main() {
  echo "🎯 Python Dependencies Installation Script"
  echo "==========================================="
  echo ""
  echo "Please wait..."
  echo ""

  trap cleanup_on_exit EXIT INT TERM

  cleanup_stale_poetry_processes

  bootstrap_pydantic_generator_dependencies

  echo ""
  echo "-------------------------------------------"
  echo ""

  generate_pydantic_models

  echo ""
  echo "-------------------------------------------"
  echo ""

  install_python_dependencies

  echo ""
  echo "-------------------------------------------"
  echo ""

  install_debugpy

  echo ""
  echo "-------------------------------------------"
  echo ""

  generate_es_mappings

  echo ""
  echo "-------------------------------------------"

  echo ""
  echo "🎉 Python dependencies installation complete!"
  echo ""
}

main "$@"
