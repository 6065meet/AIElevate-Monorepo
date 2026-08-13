#!/usr/bin/env bash
set -euo pipefail  # Exit on error, undefined var is an error, and fail in pipes

######
# Script to install Python dependencies in a Poetry workspace
# Use this each time you clone the repository, pull changes or change branch.
#
# Installs dependencies for:
#   - All service-ai-* projects
#   - All library-python-common/* projects
#   - Other Python projects with pyproject.toml
#
# Usage
# ./resource-ai/install.sh
######

# Maximum number of parallel jobs (adjust based on system resources)
MAX_PARALLEL_JOBS=4

# Get the workspace root directory (parent of resource-ai)
# Since script is in resource-ai/scripts/, we need to go up 2 levels
WORKSPACE_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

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

# Find all directories containing pyproject.toml (excluding cookiecutter templates and virtual environments)
find_python_project_dirs() {
  find "$WORKSPACE_ROOT" \
    -name "{{cookiecutter.*}}" -prune -o \
    -name ".venv" -prune -o \
    -name "venv" -prune -o \
    -name ".env" -prune -o \
    -name "env" -prune -o \
    -name "node_modules" -prune -o \
    -name "pyproject.toml" -type f -print \
    | sed 's|/pyproject.toml||' \
    | sort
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
  while IFS= read -r dir; do
    [ -z "$dir" ] && continue
    if [ -f "$dir/pyproject.toml" ]; then
      if [ ${#pids[@]} -ge $MAX_PARALLEL_JOBS ]; then
        wait ${pids[0]} || true
        pids=("${pids[@]:1}")
      fi

      (
        echo "📁 Processing: $(get_relative_path "$dir")"
        cd "$dir"

        # Use poetry install with --no-interaction to avoid prompts
        if poetry install --no-interaction --quiet; then
          echo "✅ Dependencies installed in $(get_relative_path "$dir")"
        else
          echo "⚠️  First install attempt failed in $(get_relative_path "$dir"), trying poetry lock..." >&2

          # Try poetry lock to regenerate the lock file
          if poetry lock --no-interaction --quiet; then
            echo "🔄 Lock file updated, retrying install in $(get_relative_path "$dir")..." >&2

            # Retry poetry install
            if poetry install --no-interaction --quiet; then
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

  install_failed=false
  for pid in "${pids[@]}"; do
    if ! wait $pid; then
      install_failed=true
    fi
  done

  if [ "$install_failed" = true ]; then
    echo "❌ Some dependency installations failed!"
    exit 1
  fi

  echo "✅ All Python dependencies installed"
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

# ---------- Generate Pydantic models ----------

generate_pydantic_models() {
  local script_path="$WORKSPACE_ROOT/resource-ai/scripts/generate_pydantic_models.sh"

  if [ ! -f "$script_path" ]; then
    echo "⚠️  Pydantic model generation script not found at $(get_relative_path "$script_path")"
    return 0
  fi

  echo "🏗️  Generating Pydantic models in AI services..."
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

  install_python_dependencies

  echo ""
  echo "-------------------------------------------"
  echo ""

  generate_es_mappings

  echo ""
  echo "-------------------------------------------"
  echo ""

  generate_pydantic_models

  echo ""
  echo "🎉 Python dependencies installation complete!"
  echo ""
}

main "$@"
