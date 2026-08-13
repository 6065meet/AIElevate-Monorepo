#!/usr/bin/env bash

# Verify whether a PR commit is included in a deployed service revision.
# Defaults to staging/front but supports env or explicit context overrides.

set -euo pipefail

DEFAULT_ENV="staging"
DEFAULT_NAMESPACE="front"
DEFAULT_REPO="Ailevate-LLC/platform"

usage() {
    cat <<EOF
Usage: $0 --pr <PR_NUMBER> --service <DEPLOYMENT_NAME> [options]

Required:
  --pr, -p           Pull request number (for example: 3732)
  --service, -s      Deployment name (for example: service-ux-api-webapp)

Optional:
  --env, -e          Target environment: dev|staging|test|prod (default: ${DEFAULT_ENV})
  --context, -c      Explicit kubectl context (overrides --env)
  --namespace, -n    Kubernetes namespace (default: ${DEFAULT_NAMESPACE})
  --repo, -r         GitHub repo owner/name (default: ${DEFAULT_REPO})
  --help, -h         Show this help text

Examples:
  $0 --pr 3732 --service service-ux-api-webapp
  $0 --pr 3732 --service service-ux-client-webapp --env dev
  $0 --pr 3732 --service service-ux-api-webapp --context ailevate-staging-platform
EOF
}

die() {
    echo "Error: $*" >&2
    exit 1
}

require_value() {
    local flag="$1"
    local value="${2:-}"

    if [[ -z "$value" || "$value" == --* ]]; then
        die "${flag} requires a value"
    fi
}

resolve_context_for_env() {
    local env_name="$1"

    case "$env_name" in
        dev)
            echo "ailevate-dev-platform"
            ;;
        staging)
            echo "ailevate-staging-platform"
            ;;
        test)
            echo "ailevate-test-platform"
            ;;
        prod|production)
            echo "ailevate-prod-platform"
            ;;
        *)
            die "Unsupported env '$env_name'. Use dev|staging|test|prod or pass --context"
            ;;
    esac
}

ensure_commit_exists() {
    local repo_root="$1"
    local commit_sha="$2"
    local label="$3"

    if ! git -C "$repo_root" cat-file -e "${commit_sha}^{commit}" >/dev/null 2>&1; then
        die "Could not find ${label} commit ${commit_sha} in local git history"
    fi
}

print_matching_deployments() {
    local context="$1"
    local namespace="$2"
    local service_name="$3"
    local deployment_name=""

    while IFS= read -r deployment_name; do
        [[ -n "$deployment_name" ]] || continue
        case "$deployment_name" in
            *"$service_name"*|*service-ux*)
                echo "$deployment_name" >&2
                ;;
        esac
    done < <(kubectl --context "$context" -n "$namespace" get deployment -o custom-columns=NAME:.metadata.name --no-headers 2>/dev/null || true)
}

extract_build_sha_from_describe() {
    local context="$1"
    local namespace="$2"
    local service_name="$3"
    local line=""
    local extracted=""

    while IFS= read -r line; do
        case "$line" in
            *build/git-sha:*)
                extracted="${line#*build/git-sha:}"
                extracted="${extracted#"${extracted%%[![:space:]]*}"}"
                extracted="${extracted%%[[:space:]]*}"
                printf '%s\n' "$extracted"
                return 0
                ;;
        esac
    done < <(kubectl --context "$context" -n "$namespace" describe deployment "$service_name" 2>/dev/null || true)

    return 1
}

for cmd in kubectl gh git; do
    command -v "$cmd" >/dev/null 2>&1 || die "'${cmd}' is required but not installed"
done

PR=""
SERVICE=""
ENV_NAME="$DEFAULT_ENV"
KUBE_CONTEXT=""
NAMESPACE="$DEFAULT_NAMESPACE"
REPO="$DEFAULT_REPO"

while [[ $# -gt 0 ]]; do
    case "$1" in
        --pr|-p)
            require_value "$1" "${2:-}"
            PR="$2"
            shift 2
            ;;
        --service|-s)
            require_value "$1" "${2:-}"
            SERVICE="$2"
            shift 2
            ;;
        --env|-e)
            require_value "$1" "${2:-}"
            ENV_NAME="$2"
            shift 2
            ;;
        --context|-c)
            require_value "$1" "${2:-}"
            KUBE_CONTEXT="$2"
            shift 2
            ;;
        --namespace|-n)
            require_value "$1" "${2:-}"
            NAMESPACE="$2"
            shift 2
            ;;
        --repo|-r)
            require_value "$1" "${2:-}"
            REPO="$2"
            shift 2
            ;;
        --help|-h)
            usage
            exit 0
            ;;
        *)
            die "Unknown argument '$1'. Use --help for usage"
            ;;
    esac
done

[[ -n "$PR" ]] || die "--pr is required"
[[ -n "$SERVICE" ]] || die "--service is required"

if [[ -z "$KUBE_CONTEXT" ]]; then
    KUBE_CONTEXT="$(resolve_context_for_env "$ENV_NAME")"
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"

kubectl config get-contexts "$KUBE_CONTEXT" >/dev/null 2>&1 || die "Kubectl context '$KUBE_CONTEXT' not found"

if ! kubectl --context "$KUBE_CONTEXT" -n "$NAMESPACE" get deployment "$SERVICE" >/dev/null 2>&1; then
    echo "Deployment '${SERVICE}' was not found in namespace '${NAMESPACE}' on context '${KUBE_CONTEXT}'" >&2
    echo "Matching deployments:" >&2
    print_matching_deployments "$KUBE_CONTEXT" "$NAMESPACE" "$SERVICE"
    exit 1
fi

DEPLOYED_SHA="$(kubectl --context "$KUBE_CONTEXT" -n "$NAMESPACE" get deployment "$SERVICE" -o jsonpath='{.metadata.annotations.build\/git-sha}' 2>/dev/null || true)"
if [[ "$DEPLOYED_SHA" == "<no value>" ]]; then
    DEPLOYED_SHA=""
fi
if [[ -z "$DEPLOYED_SHA" ]]; then
    DEPLOYED_SHA="$(extract_build_sha_from_describe "$KUBE_CONTEXT" "$NAMESPACE" "$SERVICE")"
fi
if [[ "$DEPLOYED_SHA" == "<no value>" ]]; then
    DEPLOYED_SHA=""
fi
[[ -n "$DEPLOYED_SHA" ]] || die "No build/git-sha annotation found on deployment '${SERVICE}'"

PR_VIEW_FIELDS="$(gh pr view "$PR" --repo "$REPO" --json state,url,title,headRefOid,mergeCommit --jq '[.state, .url, .title, .headRefOid, (.mergeCommit.oid // "")] | join("\u001f")')"
IFS=$'\x1f' read -r PR_STATE PR_URL PR_TITLE PR_HEAD_SHA PR_MERGE_SHA <<<"$PR_VIEW_FIELDS"

COMPARE_SHA="$PR_HEAD_SHA"
COMPARE_SHA_LABEL="headRefOid"

if [[ "$PR_STATE" == "MERGED" ]]; then
    [[ -n "$PR_MERGE_SHA" ]] || die "PR is merged but merge commit SHA is unavailable"
    COMPARE_SHA="$PR_MERGE_SHA"
    COMPARE_SHA_LABEL="mergeCommit"
fi

git -C "$REPO_ROOT" fetch origin --quiet

ensure_commit_exists "$REPO_ROOT" "$DEPLOYED_SHA" "deployed"
ensure_commit_exists "$REPO_ROOT" "$COMPARE_SHA" "PR ${COMPARE_SHA_LABEL}"

DEPLOYED_SUMMARY="$(git -C "$REPO_ROOT" show -s --format='%h %ci %s' "$DEPLOYED_SHA")"
COMPARE_SUMMARY="$(git -C "$REPO_ROOT" show -s --format='%h %ci %s' "$COMPARE_SHA")"

INCLUDED="no"
if git -C "$REPO_ROOT" merge-base --is-ancestor "$COMPARE_SHA" "$DEPLOYED_SHA"; then
    INCLUDED="yes"
fi

EXACT_MATCH="no"
if [[ "$COMPARE_SHA" == "$DEPLOYED_SHA" ]]; then
    EXACT_MATCH="yes"
fi

echo "Target"
echo "  context:   $KUBE_CONTEXT"
echo "  namespace: $NAMESPACE"
echo "  service:   $SERVICE"
echo ""
echo "Deployment"
echo "  git-sha:   $DEPLOYED_SHA"
echo "  commit:    $DEPLOYED_SUMMARY"
echo ""
echo "PR"
echo "  number:    $PR"
echo "  state:     $PR_STATE"
echo "  compare:   $COMPARE_SHA_LABEL"
echo "  sha:       $COMPARE_SHA"
echo "  commit:    $COMPARE_SUMMARY"
echo "  title:     $PR_TITLE"
echo "  url:       $PR_URL"
echo ""
echo "Result"
echo "  included:  $INCLUDED"
echo "  exact:     $EXACT_MATCH"

if [[ "$INCLUDED" == "yes" ]]; then
    exit 0
fi

exit 2
