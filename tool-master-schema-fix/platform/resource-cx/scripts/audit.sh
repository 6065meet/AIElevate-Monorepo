#!/usr/bin/env bash
set -euo pipefail  # Exit on error, undefined var is an error, and fail in pipes

######
# Script to audit all Node.js projects in the workspace
# Runs npm audit on each project and provides a clear summary
#
# Usage:
# At the root of the project:
# ./resource-cx/scripts/audit.sh
# ./resource-cx/scripts/audit.sh fix
# ./resource-cx/scripts/audit.sh fix --force
#
# Or from any directory:
# bash resource-cx/scripts/audit.sh
######

# Maximum number of parallel jobs
MAX_PARALLEL_JOBS=4

# Get the workspace root directory (parent of resource-cx)
WORKSPACE_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

# Temporary directory for audit results
TEMP_DIR="$(mktemp -d)"
trap "rm -rf '$TEMP_DIR'" EXIT

# Color codes
RED='\033[0;31m'
YELLOW='\033[1;33m'
GREEN='\033[0;32m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
BOLD='\033[1m'
NC='\033[0m' # No Color

# Script mode
AUDIT_MODE="audit"
AUDIT_FORCE="false"

# ---------- Helpers ----------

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

# Find all directories containing package.json (ignoring node_modules, .venv and design-system submodule)
find_package_dirs() {
  find "$WORKSPACE_ROOT" \( -name "node_modules" -o -name ".venv" \) -prune -o -name "package.json" -type f -print \
    | sed 's|/package.json||' \
    | grep -v "service-ux-client-webapp/libraries/design-system" \
    | sort
}

parse_args() {
  case "$#" in
    0)
      ;;
    1)
      case "$1" in
        fix)
          AUDIT_MODE="fix"
          ;;
        -h|--help)
          print_usage
          exit 0
          ;;
        *)
          print_invalid_args
          ;;
      esac
      ;;
    2)
      if [ "$1" = "fix" ] && [ "$2" = "--force" ]; then
        AUDIT_MODE="fix"
        AUDIT_FORCE="true"
      else
        print_invalid_args
      fi
      ;;
    *)
      print_invalid_args
      ;;
  esac
}

print_invalid_args() {
  echo -e "${RED}❌ Invalid arguments${NC}"
  echo ""
  print_usage
  exit 1
}

print_usage() {
  echo "Usage:"
  echo -e "  ${CYAN}./resource-cx/scripts/audit.sh${NC}"
  echo -e "  ${CYAN}./resource-cx/scripts/audit.sh fix${NC}"
  echo -e "  ${CYAN}./resource-cx/scripts/audit.sh fix --force${NC}"
}

print_header() {
  echo -e "${BOLD}🔒 Node.js Security Audit${NC}"
  echo -e "Workspace: ${CYAN}$WORKSPACE_ROOT${NC}"
  echo -e "Mode: ${CYAN}$AUDIT_MODE${NC}"
  echo ""
  echo -e "${BOLD}Available args${NC}"
  echo -e "  ${CYAN}fix${NC}         Run ${CYAN}npm audit fix${NC} in each vulnerable project"
  echo -e "  ${CYAN}fix --force${NC} Run ${CYAN}npm audit fix --force${NC} in each vulnerable project"
  echo ""
}

run_fix() {
  local vulnerable_projects=("$@")

  if [ "${#vulnerable_projects[@]}" -eq 0 ]; then
    return 0
  fi

  local fix_args=(audit fix)
  if [ "$AUDIT_FORCE" = "true" ]; then
    fix_args+=(--force)
  fi

  echo -e "${CYAN}================================================${NC}"
  echo -e "${BOLD}🛠️  APPLYING FIXES${NC}"
  echo -e "${CYAN}================================================${NC}"
  echo ""

  local fix_failures=0
  local total_projects="${#vulnerable_projects[@]}"
  local index=0

  for dir in "${vulnerable_projects[@]}"; do
    index=$((index + 1))
    local rel_path
    rel_path="$(get_relative_path "$dir")"

    echo -e "${CYAN}[$index/$total_projects]${NC} Fixing: $rel_path"
    if (cd "$dir" && npm "${fix_args[@]}"); then
      echo -e "${GREEN}✅ Fix command completed for $rel_path${NC}"
    else
      echo -e "${RED}❌ Fix command failed for $rel_path${NC}"
      fix_failures=$((fix_failures + 1))
    fi
    echo ""
  done

  if [ "$fix_failures" -gt 0 ]; then
    echo -e "${YELLOW}⚠️  Fix completed with failures in $fix_failures project(s).${NC}"
    return 1
  fi

  echo -e "${GREEN}${BOLD}✅ Fix pass completed.${NC}"
  echo ""
}

# ---------- Run npm audit ----------

run_audit() {
  echo -e "${BOLD}🔍 Security Audit Report${NC}"
  echo -e "${CYAN}================================================${NC}"
  echo ""

  PACKAGE_DIRS="$(find_package_dirs)"
  if [ -z "$PACKAGE_DIRS" ]; then
    echo -e "${RED}❌ No package.json files found in the workspace${NC}"
    exit 1
  fi

  local total_projects=0
  local projects_with_vulnerabilities=0

  # Count total projects
  total_projects=$(echo "$PACKAGE_DIRS" | wc -l | tr -d ' ')

  echo -e "${BLUE}📦 Found $total_projects Node.js projects${NC}"
  echo ""

  # Create arrays to store results
  declare -A critical_vulns=()
  declare -A high_vulns=()
  declare -A moderate_vulns=()
  declare -A low_vulns=()
  declare -A total_vulns=()
  declare -A audit_status=()
  local -a vulnerable_dirs=()

  local index=0

  # Run audits
  while IFS= read -r dir; do
    [ -z "$dir" ] && continue
    index=$((index + 1))

    local rel_path
    rel_path="$(get_relative_path "$dir")"

    echo -ne "${CYAN}[$index/$total_projects]${NC} Auditing: $rel_path..."

    if [ ! -f "$dir/package-lock.json" ] && [ ! -f "$dir/npm-shrinkwrap.json" ]; then
      echo -e " ${YELLOW}⚠️  SKIPPED (no lockfile)${NC}"
      audit_status["$rel_path"]="skipped"
      continue
    fi

    # Run npm audit and capture output
    local audit_file="$TEMP_DIR/audit_${index}.json"
    if cd "$dir" && npm audit --json > "$audit_file" 2>&1; then
      echo -e " ${GREEN}✅ NO VULNERABILITIES${NC}"
      audit_status["$rel_path"]="clean"
      critical_vulns["$rel_path"]=0
      high_vulns["$rel_path"]=0
      moderate_vulns["$rel_path"]=0
      low_vulns["$rel_path"]=0
      total_vulns["$rel_path"]=0
    else
      # Parse audit results
      if [ -f "$audit_file" ]; then
        local crit=$(jq -r '.metadata.vulnerabilities.critical // 0' "$audit_file" 2>/dev/null || echo "0")
        local high=$(jq -r '.metadata.vulnerabilities.high // 0' "$audit_file" 2>/dev/null || echo "0")
        local mod=$(jq -r '.metadata.vulnerabilities.moderate // 0' "$audit_file" 2>/dev/null || echo "0")
        local low=$(jq -r '.metadata.vulnerabilities.low // 0' "$audit_file" 2>/dev/null || echo "0")
        local total=$((crit + high + mod + low))

        critical_vulns["$rel_path"]=$crit
        high_vulns["$rel_path"]=$high
        moderate_vulns["$rel_path"]=$mod
        low_vulns["$rel_path"]=$low
        total_vulns["$rel_path"]=$total

        if [ "$total" -gt 0 ]; then
          echo -e " ${RED}❌ FOUND $total VULNERABILITIES${NC} (${RED}critical: $crit${NC}, ${YELLOW}high: $high${NC})"
          audit_status["$rel_path"]="vulnerable"
          vulnerable_dirs+=("$dir")
          projects_with_vulnerabilities=$((projects_with_vulnerabilities + 1))
        else
          echo -e " ${GREEN}✅ NO VULNERABILITIES${NC}"
          audit_status["$rel_path"]="clean"
        fi
      else
        echo -e " ${RED}❌ AUDIT FAILED${NC}"
        audit_status["$rel_path"]="error"
      fi
    fi
  done <<< "$PACKAGE_DIRS"

  # Print summary
  echo ""
  echo -e "${CYAN}================================================${NC}"
  echo -e "${BOLD}📊 AUDIT SUMMARY${NC}"
  echo -e "${CYAN}================================================${NC}"
  echo ""

  if [ "$projects_with_vulnerabilities" -eq 0 ]; then
    echo -e "${GREEN}${BOLD}🎉 ALL PROJECTS ARE SECURE!${NC}"
    echo -e "${GREEN}No vulnerabilities found in any project.${NC}"
  else
    echo -e "${RED}${BOLD}⚠️  VULNERABILITIES DETECTED${NC}"
    echo -e "Projects with vulnerabilities: ${RED}$projects_with_vulnerabilities${NC} / $total_projects"
    echo ""

    # Sort projects by severity (critical first)
    echo -e "${BOLD}Projects requiring attention:${NC}"
    echo ""

    # Critical vulnerabilities first
    local has_critical=false
    while IFS= read -r dir; do
      [ -z "$dir" ] && continue
      local rel_path
      rel_path=$(get_relative_path "$dir")

      if [ "${critical_vulns[$rel_path]:-0}" -gt 0 ]; then
        has_critical=true
        local crit="${critical_vulns[$rel_path]:-0}"
        local high="${high_vulns[$rel_path]:-0}"
        local mod="${moderate_vulns[$rel_path]:-0}"
        local low="${low_vulns[$rel_path]:-0}"
        local total="${total_vulns[$rel_path]:-0}"

        echo -e "${RED}🚨 CRITICAL${NC} $rel_path"
        echo -e "   Total: ${BOLD}$total${NC} vulnerabilities"
        echo -e "   ${RED}Critical: $crit${NC} | ${YELLOW}High: $high${NC} | Moderate: $mod | Low: $low"
        echo ""
      fi
    done <<< "$PACKAGE_DIRS"

    # High vulnerabilities
    local has_high=false
    while IFS= read -r dir; do
      [ -z "$dir" ] && continue
      local rel_path
      rel_path=$(get_relative_path "$dir")

      if [ "${critical_vulns[$rel_path]:-0}" -eq 0 ] && [ "${high_vulns[$rel_path]:-0}" -gt 0 ]; then
        has_high=true
        local high="${high_vulns[$rel_path]:-0}"
        local mod="${moderate_vulns[$rel_path]:-0}"
        local low="${low_vulns[$rel_path]:-0}"
        local total="${total_vulns[$rel_path]:-0}"

        echo -e "${YELLOW}⚠️  HIGH${NC} $rel_path"
        echo -e "   Total: ${BOLD}$total${NC} vulnerabilities"
        echo -e "   ${YELLOW}High: $high${NC} | Moderate: $mod | Low: $low"
        echo ""
      fi
    done <<< "$PACKAGE_DIRS"

    # Moderate/Low vulnerabilities
    local has_moderate=false
    while IFS= read -r dir; do
      [ -z "$dir" ] && continue
      local rel_path
      rel_path=$(get_relative_path "$dir")

      if [ "${critical_vulns[$rel_path]:-0}" -eq 0 ] && [ "${high_vulns[$rel_path]:-0}" -eq 0 ] && [ "${total_vulns[$rel_path]:-0}" -gt 0 ]; then
        has_moderate=true
        local mod="${moderate_vulns[$rel_path]:-0}"
        local low="${low_vulns[$rel_path]:-0}"
        local total="${total_vulns[$rel_path]:-0}"

        echo -e "${BLUE}ℹ️  MODERATE/LOW${NC} $rel_path"
        echo -e "   Total: ${BOLD}$total${NC} vulnerabilities"
        echo -e "   Moderate: $mod | Low: $low"
        echo ""
      fi
    done <<< "$PACKAGE_DIRS"

    if [ "$AUDIT_MODE" = "fix" ]; then
      run_fix "${vulnerable_dirs[@]}"
    fi
  fi

    # List clean projects
    local clean_count=0
    while IFS= read -r dir; do
      [ -z "$dir" ] && continue
      local rel_path
      rel_path=$(get_relative_path "$dir")
      if [ "${audit_status[$rel_path]:-}" = "clean" ]; then
        clean_count=$((clean_count + 1))
      fi
    done <<< "$PACKAGE_DIRS"

    if [ "$clean_count" -gt 0 ]; then
      echo -e "${GREEN}✅ Clean projects ($clean_count):${NC}"
      while IFS= read -r dir; do
        [ -z "$dir" ] && continue
        local rel_path
        rel_path=$(get_relative_path "$dir")
        if [ "${audit_status[$rel_path]:-}" = "clean" ]; then
          echo -e "   • $rel_path"
        fi
      done <<< "$PACKAGE_DIRS"
      echo ""
    fi

  # Exit with error if vulnerabilities found
  if [ "$projects_with_vulnerabilities" -gt 0 ]; then
    if [ "$AUDIT_MODE" = "fix" ]; then
      return 0
    fi

    exit 1
  fi
}

# ---------- Main ----------

main() {
  parse_args "$@"
  print_header

  # Check if jq is available
  if ! command -v jq &> /dev/null; then
    echo -e "${YELLOW}⚠️  Warning: 'jq' is not installed. Results may be less detailed.${NC}"
    echo -e "   Install with: ${CYAN}brew install jq${NC} (macOS) or ${CYAN}apt-get install jq${NC} (Ubuntu)"
    echo ""
  fi

  run_audit

  echo ""
  echo -e "${GREEN}${BOLD}✅ Audit complete!${NC}"
}

main "$@"
