#!/usr/bin/env bash
set -euo pipefail

# This script protects the separation between the main app in src and the
# onboarding app in src-onboarding. It fails fast when one app imports code
# from the other, so each surface can stay independently buildable and avoid
# accidental cross-app coupling.

if ! command -v grep >/dev/null 2>&1; then
  echo "Error: 'grep' is required for boundary checks."
  exit 1
fi

ONBOARDING_FORBIDDEN="from ['\"](@/src/|\.\./(\.\./)*src/|/src/)"
MAIN_FORBIDDEN="from ['\"](@/src-onboarding/|@/onboarding/|\.\./(\.\./)*src-onboarding/|/src-onboarding/)"

check_boundary() {
  local pattern="$1"
  local root_dir="$2"
  local output_file="$3"
  local found_match=1

  : >"$output_file"

  while IFS= read -r -d '' file_path; do
    if grep -nE -- "$pattern" "$file_path" >>"$output_file"; then
      found_match=0
    fi
  done < <(find "$root_dir" -type f \( -name '*.ts' -o -name '*.tsx' \) -print0)

  return "$found_match"
}

if check_boundary "$ONBOARDING_FORBIDDEN" src-onboarding /tmp/onboarding-boundary-violations.txt; then
  echo "\nBoundary violation: src-onboarding must not import from src"
  cat /tmp/onboarding-boundary-violations.txt
  exit 1
fi

if check_boundary "$MAIN_FORBIDDEN" src /tmp/main-boundary-violations.txt; then
  echo "\nBoundary violation: src must not import from src-onboarding"
  cat /tmp/main-boundary-violations.txt
  exit 1
fi

echo "App boundary checks passed"
