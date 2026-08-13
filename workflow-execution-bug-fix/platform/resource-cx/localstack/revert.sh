#!/bin/bash

# =============================================================================
# LocalStack Revert Script
# =============================================================================

# Color definitions
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
PURPLE='\033[0;35m'
RED='\033[0;31m'
BOLD='\033[1m'
NC='\033[0m' # No Color

# Global variables
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# =============================================================================
# Functions
# =============================================================================

# Revert LocalStack environment configurations
revert_localstack_env() {
    echo ""
    echo -e "${PURPLE}${BOLD}🔄 Reverting LocalStack environment configurations${NC}"
    echo ""

    local project_root="$SCRIPT_DIR/../.."

    local services=(
        "service-ai-gateway"
        "service-ai-data"
    )

    local reverted_any=false

    for service in "${services[@]}"; do
        local service_dir="$project_root/$service"
        local env_file="$service_dir/.env"
        local backup_file="$service_dir/.env.original"

        echo -e "${BLUE}📁 Processing $service...${NC}"

        # Check if backup exists
        if [ -f "$backup_file" ]; then
            # Restore backup
            cp "$backup_file" "$env_file"
            echo -e "  ✅ Restored .env from .env.original"

            # Remove backup file
            rm "$backup_file"
            echo -e "  ✅ Cleaned up .env.original backup"

            reverted_any=true
        else
            echo -e "  ${YELLOW}⚠️  No backup found (.env.original missing)${NC}"
        fi
    done

    # Clean up kubectl port-forward if it was started by LocalStack
    if [ -f "/tmp/localstack_port_forward.pid" ]; then
        local pf_pid=$(cat /tmp/localstack_port_forward.pid)
        if kill -0 "$pf_pid" 2>/dev/null; then
            echo -e "${BLUE}🔄 Stopping kubectl port-forward (PID: $pf_pid)...${NC}"
            kill "$pf_pid" 2>/dev/null
            echo -e "${GREEN}✅ kubectl port-forward stopped${NC}"
        fi
        rm -f /tmp/localstack_port_forward.pid
    fi

    echo ""
    if [ "$reverted_any" = true ]; then
        echo -e "${GREEN}✅ LocalStack environment revert complete${NC}"
    else
        echo -e "${YELLOW}⚠️  No LocalStack configurations found to revert${NC}"
    fi
}

# =============================================================================
# Main Script Execution
# =============================================================================

main() {
    echo ""
    echo -e "${PURPLE}${BOLD}🔙 LocalStack Configuration Revert${NC}"
    echo ""
    echo -e "This will restore your original .env files from .env.original backups"
    echo ""

    read -p "$(echo -e "${YELLOW}Are you sure you want to revert LocalStack configurations? (y/N): ${NC}")" -n 1 -r
    echo    # Move to a new line

    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        echo ""
        echo -e "${YELLOW}👋 Revert cancelled${NC}"
        exit 0
    fi

    revert_localstack_env
}

# Run main function
main
