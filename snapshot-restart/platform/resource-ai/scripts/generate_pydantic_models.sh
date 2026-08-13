#!/usr/bin/env bash
set -euo pipefail  # Exit on error, undefined var is an error, and fail in pipes

######
# Script to generate Pydantic models in all AI services
# Use this after making changes to schemas that require model regeneration.
#
# Runs "poetry run generate-pydantic-models" in:
#   - All service-ai-* projects
#
# Usage
# ./resource-ai/scripts/generate_pydantic_models.sh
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

# Find all AI service directories (service-ai-*)
find_ai_service_dirs() {
  find "$WORKSPACE_ROOT" -maxdepth 1 -type d -name "service-ai-*" | sort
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

# Check if a Poetry script exists in pyproject.toml
has_poetry_script() {
  local dir="$1"
  local script_name="$2"

  if [ ! -f "$dir/pyproject.toml" ]; then
    return 1
  fi

  # Check if the script is defined in [tool.poetry.scripts]
  grep -q "^\s*${script_name}\s*=" "$dir/pyproject.toml" 2>/dev/null
}

# ---------- Generate Pydantic models ----------

generate_pydantic_models() {
  echo "🏗️  Generating Pydantic models in AI services..."
  echo ""

  check_poetry_installed
  echo ""

  AI_SERVICE_DIRS="$(find_ai_service_dirs)"
  if [ -z "$AI_SERVICE_DIRS" ]; then
    echo "❌ No AI service projects found in the workspace"
    exit 1
  fi

  echo "🔍 Found AI services:"
  echo "$AI_SERVICE_DIRS" | while IFS= read -r dir; do
    [ -z "$dir" ] && continue
    echo "  - $(get_relative_path "$dir")"
  done
  echo ""

  echo "🚀 Generating Pydantic models (max $MAX_PARALLEL_JOBS parallel jobs)..."

  pids=()
  services_processed=0

  while IFS= read -r dir; do
    [ -z "$dir" ] && continue
    if [ -f "$dir/pyproject.toml" ]; then
      # Check if the service has library-ai-pydantic-model-generator as a dependency
      if ! grep -q "library-ai-pydantic-model-generator" "$dir/pyproject.toml" 2>/dev/null; then
        echo "⏭️  Skipping $(get_relative_path "$dir") - no library-ai-pydantic-model-generator dependency"
        continue
      fi

      services_processed=$((services_processed + 1))

      if [ ${#pids[@]} -ge $MAX_PARALLEL_JOBS ]; then
        wait ${pids[0]} || true
        pids=("${pids[@]:1}")
      fi

      (
        echo "📁 Processing: $(get_relative_path "$dir")"
        cd "$dir"

        # Run generate-pydantic-models command
        if poetry run generate-pydantic-models; then
          echo "✅ Pydantic models generated in $(get_relative_path "$dir")"
        else
          echo "⚠️  Failed to generate Pydantic models in $(get_relative_path "$dir")" >&2
          exit 1
        fi
      ) &
      pids+=($!)
    else
      echo "⚠️  Skipping $(get_relative_path "$dir") - pyproject.toml not found"
    fi
  done <<< "$AI_SERVICE_DIRS"

  if [ $services_processed -eq 0 ]; then
    echo "ℹ️  No services with generate-pydantic-models command found"
    return 0
  fi

  # Wait for remaining jobs with warnings instead of errors
  generation_failed=false
  for pid in "${pids[@]}"; do
    if ! wait $pid; then
      generation_failed=true
    fi
  done

  if [ "$generation_failed" = true ]; then
    echo "⚠️  Some Pydantic model generations failed, but continuing..."
  else
    echo "✅ All Pydantic models generated successfully"
  fi
}

# ---------- Main ----------

main() {
  echo "🎯 Generate Pydantic Models Script"
  echo "==================================="
  echo ""

  generate_pydantic_models

  echo ""
  echo "🎉 Pydantic model generation complete!"
  echo ""
}

main "$@"
