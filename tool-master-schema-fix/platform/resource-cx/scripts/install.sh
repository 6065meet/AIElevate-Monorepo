#!/usr/bin/env bash
set -euo pipefail  # Exit on error, undefined var is an error, and fail in pipes

######
# Script to install dependencies and build libraries in a Node.js workspace
# Use this each time you clone the repository, pull changes or change branch.
#
# Adds Zod version verification from package-lock.json:
#   - Pre-install: check lockfiles (if present) are consistent
#   - Post-install: check lockfiles are still consistent
#
# Usage:
# At the root of the project:
# make cx-install
######

# Maximum number of parallel jobs (adjust based on system resources)
MAX_PARALLEL_JOBS=4

# Get the workspace root directory (parent of resource-cx)
WORKSPACE_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

echo $WORKSPACE_ROOT

# ---------- Git submodule setup ----------

setup_submodules() {
  echo "🔗 Synchronizing Git submodules..."

  # Initialize and fetch all submodules
  if git submodule update --init --recursive; then
    echo "✅ Submodules synchronized"
  else
    echo "❌ Failed to synchronize submodules" >&2
    exit 1
  fi

  # Configure Git to automatically update submodules on branch changes
  if git config submodule.recurse true; then
    echo "✅ Configured Git to auto-update submodules on branch changes"
  else
    echo "⚠️  Could not configure submodule.recurse (non-fatal)"
  fi

  # Optional: auto-fetch submodule updates on pull
  if git config fetch.recurseSubmodules on-demand; then
    echo "✅ Configured Git to fetch submodule updates with git pull"
  else
    echo "⚠️  Could not configure fetch.recurseSubmodules (non-fatal)"
  fi

  echo ""
}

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

# Find all directories containing package.json (ignoring node_modules and design-system submodule)
find_package_dirs() {
  find "$WORKSPACE_ROOT" \( -name "node_modules" -o -name ".venv" \) -prune -o -name "package.json" -type f -print \
    | sed 's|/package.json||' \
    | grep -v "service-ux-client-webapp/libraries/design-system" \
    | grep -v "service-sre" \
    | sort
}

# Find all directories containing package-lock.json for the Zod lockfile
# consistency check. Excludes:
#   - node_modules and .venv directories (not standalone projects)
#   - service-sre-* (out of scope for CX install)
#   - service-ux-client-webapp/libraries/design-system: the DS submodule is
#     excluded from npm ci (see find_package_dirs) and intentionally uses a
#     different Zod devDependency version than the monorepo. Its lockfile must
#     not be included here or it will always fail the version consistency check.
#     The ds:sync-deps script surfaces this drift as a non-fatal warning instead.
find_lock_dirs() {
  find "$WORKSPACE_ROOT" \( -name "node_modules" -o -name ".venv" \) -prune -o -name "package-lock.json" -type f -print \
    | sed 's|/package-lock.json||' \
    | grep -v "service-ux-client-webapp/libraries/design-system" \
    | grep -v "service-sre" \
    | sort
}

# Read locked zod version from package-lock.json (supports v1/v2/v3)
read_locked_zod_from_lock() {
  local dir="$1"
  if [ ! -f "$dir/package-lock.json" ]; then
    echo ""
    return 0
  fi

  node -e '
    const fs = require("fs");
    const p = process.argv[1] + "/package-lock.json";
    try {
      const lock = JSON.parse(fs.readFileSync(p, "utf8"));
      // v2/v3 format
      if (lock.packages && lock.packages["node_modules/zod"] && lock.packages["node_modules/zod"].version) {
        process.stdout.write(lock.packages["node_modules/zod"].version);
        process.exit(0);
      }
      // v1 format
      if (lock.dependencies && lock.dependencies.zod && lock.dependencies.zod.version) {
        process.stdout.write(lock.dependencies.zod.version);
        process.exit(0);
      }
    } catch {}
    process.stdout.write("");
  ' "$dir" 2>/dev/null || true
}

verify_locked_zod_versions() {
  echo "🔎 Verifying locked Zod versions from package-lock.json…"
  local lock_dirs
  lock_dirs="$(find_lock_dirs)"

  if [ -z "$lock_dirs" ]; then
    echo "ℹ️  No package-lock.json files found; skipping Zod lock verification."
    return 0
  fi

  local versions=()
  local any=false

  while IFS= read -r d; do
    [ -z "$d" ] && continue
    local v
    v="$(read_locked_zod_from_lock "$d")"
    if [ -n "$v" ]; then
      any=true
      versions+=("$v")
      echo "  • $(get_relative_path "$d") → zod locked: $v"
    else
      echo "  • $(get_relative_path "$d") → zod not present in lockfile"
    fi
  done <<< "$lock_dirs"

  if [ "$any" = false ]; then
    echo "ℹ️  No zod entry found in any lockfile."
    return 0
  fi

  # Get unique versions using sort and uniq
  local unique_versions
  if [ ${#versions[@]} -gt 0 ]; then
    unique_versions="$(printf '%s\n' "${versions[@]}" | sort -u)"
  else
    unique_versions=""
  fi
  local unique_count
  unique_count="$(echo "$unique_versions" | wc -l | tr -d ' ')"

  if [ "$unique_count" -gt 1 ]; then
    echo "❌ Mismatched locked zod versions detected:"
    echo "$unique_versions" | sed 's/^/   - /'
    echo "👉 Align all projects to the same zod version, update lockfiles (e.g., use the same version by using 'npx ncu -i')."
    exit 1
  fi

  local first_version
  first_version="$(echo "$unique_versions" | head -n1)"
  echo "✅ Locked zod version is consistent: $first_version"
}

# ---------- Install dependencies ----------

install_dependencies() {
  echo "📦 Installing dependencies..."
  echo ""

  PACKAGE_DIRS="$(find_package_dirs)"
  if [ -z "$PACKAGE_DIRS" ]; then
    echo "❌ No package.json files found in the workspace"
    exit 1
  fi

  echo "🔍 Found Node.js projects (except service-sre-*):"
  echo "$PACKAGE_DIRS" | while IFS= read -r dir; do
    [ -z "$dir" ] && continue
    echo "  - $(get_relative_path "$dir")"
  done
  echo ""

  # Pre-install: verify lockfiles (useful on fresh checkout)
  verify_locked_zod_versions
  echo ""

  echo "🚀 Installing dependencies with npm ci (max $MAX_PARALLEL_JOBS parallel jobs)..."

  pids=()
  while IFS= read -r dir; do
    [ -z "$dir" ] && continue
    if [ -f "$dir/package.json" ]; then
      if [ ${#pids[@]} -ge $MAX_PARALLEL_JOBS ]; then
        wait ${pids[0]} || true
        pids=("${pids[@]:1}")
      fi

      (
        echo "📁 Processing: $(get_relative_path "$dir")"
        cd "$dir"
        if npm ci --silent; then
          echo "✅ Dependencies installed in $(get_relative_path "$dir")"
        else
          echo "❌ Failed to install dependencies in $(get_relative_path "$dir")" >&2
          exit 1
        fi
      ) &
      pids+=($!)
    else
      echo "⚠️  Skipping $(get_relative_path "$dir") - package.json not found"
    fi
  done <<< "$PACKAGE_DIRS"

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

  echo "✅ All dependencies installed"
  echo ""

  # Post-install: verify lockfiles again (they should all agree)
  verify_locked_zod_versions
}

# ---------- Build libraries ----------

build_libraries() {
  echo ""
  echo "🔨 Building libraries..."
  echo ""

  if [ -d "$WORKSPACE_ROOT/library-nodejs-common" ]; then
    echo "🔍 Checking for libraries inside library-nodejs-common..."
    LIB_DIRS=$(find "$WORKSPACE_ROOT/library-nodejs-common" \( -name "node_modules" -o -name ".venv" \) -prune -o -name "package.json" -type f -print | sed 's|/package.json||' | grep -v "service-ux-client-webapp/libraries/design-system" | sort)

    if [ -n "$LIB_DIRS" ]; then
      echo "📚 Found libraries:"
      echo "$LIB_DIRS" | while IFS= read -r lib_dir; do
        [ -z "$lib_dir" ] && continue
        echo "  - $(get_relative_path "$lib_dir")"
      done

      # Generate column IDs for library-common-resources
      echo ""
      echo "🤖 Generating column ID constants..."
      RESOURCES_DIR="$WORKSPACE_ROOT/library-nodejs-common/library-common-resources"
      if [ -d "$RESOURCES_DIR" ] && [ -f "$RESOURCES_DIR/package.json" ]; then
        (
          cd "$RESOURCES_DIR"
          if npm run generate:column-ids --if-present; then
            echo "✅ Column ID constants generated"
          else
            echo "⚠️  Failed to generate column IDs (non-fatal)"
          fi
        )
      fi
      echo ""

      build_pids=()
      for lib_dir in $LIB_DIRS; do
        # Skip library-common-resources as it's used directly via TS alias
        if [[ "$lib_dir" == *"/library-common-resources" ]]; then
          echo "⏭️  Skipping $(get_relative_path "$lib_dir") (used via TS alias)"
          continue
        fi
        if [ ${#build_pids[@]} -ge $MAX_PARALLEL_JOBS ]; then
          wait ${build_pids[0]} || true
          build_pids=("${build_pids[@]:1}")
        fi

        (
          echo "🔨 Building: $(get_relative_path "$lib_dir")"
          cd "$lib_dir"
          if [ -f "package.json" ]; then
            if npm run build --dry-run >/dev/null 2>&1; then
              if npm run build; then
                echo "✅ $(get_relative_path "$lib_dir") built successfully"
              else
                echo "❌ Build failed in $(get_relative_path "$lib_dir")" >&2
                exit 1
              fi
            else
              echo "⚠️  No build script found in $(get_relative_path "$lib_dir"), skipping build"
            fi
          else
            echo "⚠️  No package.json found in $(get_relative_path "$lib_dir")"
          fi
        ) &
        build_pids+=($!)
      done

      build_failed=false
      for pid in "${build_pids[@]}"; do
        if ! wait $pid; then
          build_failed=true
        fi
      done

      if [ "$build_failed" = true ]; then
        echo "❌ Some library builds failed!"
        exit 1
      fi

      echo "✅ All libraries built"
    else
      echo "ℹ️  No libraries found in library-nodejs-common"
    fi
  else
    echo "⚠️  library-nodejs-common directory not found"
  fi
}

# ---------- Main ----------

main() {
  setup_submodules
  install_dependencies
  build_libraries
  echo ""
  echo "🎉 Installation and build complete!"
}

main "$@"
