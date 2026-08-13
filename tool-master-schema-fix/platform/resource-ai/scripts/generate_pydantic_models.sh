#!/usr/bin/env bash
set -euo pipefail  # Exit on error, undefined var is an error, and fail in pipes

######
# Script to generate shared Pydantic models from monorepo schemas.
# Use this after making changes to schemas that require model regeneration.
#
# Runs the generator from the library_ai_pydantic_model_generator Poetry project.
#
# Usage
# ./resource-ai/scripts/generate_pydantic_models.sh
######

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
  local generator_dir="$WORKSPACE_ROOT/library-python-common/library_ai_pydantic_model_generator"

  echo "🏗️  Generating shared Pydantic models..."
  echo ""

  check_poetry_installed
  echo ""

  if [ ! -f "$generator_dir/pyproject.toml" ]; then
    echo "❌ Pydantic model generator project not found at $(get_relative_path "$generator_dir")"
    exit 1
  fi

  echo "📁 Generator project: $(get_relative_path "$generator_dir")"
  echo ""

  echo "🚀 Generating Pydantic models..."

  if (cd "$generator_dir" && poetry run python -m pydantic_scripts.generate_pydantic_models); then
    echo "✅ Shared Pydantic models generated successfully"
  else
    echo "❌ Failed to generate shared Pydantic models" >&2
    exit 1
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
