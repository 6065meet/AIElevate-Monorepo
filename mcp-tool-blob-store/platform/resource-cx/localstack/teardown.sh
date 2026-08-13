#!/bin/bash

# =============================================================================
# LocalStack Teardown Script
# =============================================================================
#
# DESCRIPTION:
#   This script performs configurable cleanup of LocalStack resources based on
#   the teardown options specified in the .env file. It provides granular control
#   over what gets cleaned up, with warnings for destructive operations.
#
# FEATURES:
#   • Configurable cleanup operations via .env settings
#   • User warnings before destructive operations
#   • Conditional cleanup based on TEARDOWN_* flags
#   • Safe cleanup of background processes
#   • Cross-platform support (macOS and Linux)
#
# TEARDOWN OPTIONS (configured in .env):
#   • TEARDOWN_STOP_ES=1              - Stop Elasticsearch containers
#   • TEARDOWN_DESTROY_ES=1           - Destroy ES data (WARNING: data loss!)
#   • TEARDOWN_CLEAN_BOOTSTRAP=1      - Remove /tmp/bootstrap* files
#   • TEARDOWN_STOP_PORT_FORWARD=1    - Stop kubectl port-forward
#   • TEARDOWN_CLEAN_COMPILED_RESOURCES=1 - Remove compiled-resources directory
#
# USAGE:
#   ./teardown.sh                     - Run with current .env configuration
#   make cx-teardown-localstack       - Run via Makefile
#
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

# Load configuration from .env file with .env.template taking precedence
load_config() {
    local env_file="$SCRIPT_DIR/.env"
    local env_template="$SCRIPT_DIR/.env.template"
    local config_loaded=false

    # First, load .env.template if it exists
    if [ -f "$env_template" ]; then
        # shellcheck disable=SC1090
        source "$env_template"
        config_loaded=true
    fi

    # Then, load .env (overrides template)
    if [ -f "$env_file" ]; then
        # shellcheck disable=SC1090
        source "$env_file"
        config_loaded=true
    fi

    if [ "$config_loaded" = true ]; then
        return 0
    else
        return 1
    fi
}

# Display teardown plan based on configuration
display_teardown_plan() {
    echo ""
    echo -e "${PURPLE}${BOLD}🗑️  LocalStack Teardown Plan${NC}"
    echo ""

    if ! load_config; then
        echo -e "${RED}❌ Could not load configuration from .env${NC}"
        return 1
    fi

    echo -e "${BLUE}📋 The following operations will be performed:${NC}"
    echo ""

    local has_destructive=false
    local operation_count=0

    # Check each teardown option and display plan
    if [ "${TEARDOWN_STOP_ES:-0}" = "1" ]; then
        echo -e "  ${CYAN}✓${NC} Stop Elasticsearch and Kibana containers"
        operation_count=$((operation_count + 1))
    fi

    if [ "${TEARDOWN_DESTROY_ES:-0}" = "1" ]; then
        echo -e "  ${RED}⚠${NC}  ${RED}${BOLD}Destroy Elasticsearch data (DESTRUCTIVE!)${NC}"
        has_destructive=true
        operation_count=$((operation_count + 1))
    fi

    if [ "${TEARDOWN_CLEAN_BOOTSTRAP:-0}" = "1" ]; then
        echo -e "  ${CYAN}✓${NC} Remove /tmp/bootstrap* files"
        operation_count=$((operation_count + 1))
    fi

    if [ "${TEARDOWN_STOP_PORT_FORWARD:-0}" = "1" ]; then
        echo -e "  ${CYAN}✓${NC} Stop kubectl port-forward process"
        operation_count=$((operation_count + 1))
    fi

    if [ "${TEARDOWN_CLEAN_COMPILED_RESOURCES:-0}" = "1" ]; then
        echo -e "  ${CYAN}✓${NC} Remove compiled-resources directory"
        operation_count=$((operation_count + 1))
    fi

    echo ""

    if [ $operation_count -eq 0 ]; then
        echo -e "${YELLOW}⚠️  No teardown operations are enabled in .env${NC}"
        echo -e "  💡 Set TEARDOWN_* options in .env to enable cleanup operations"
        return 1
    fi

    if [ "$has_destructive" = true ]; then
        echo -e "${RED}${BOLD}⚠️  WARNING: DESTRUCTIVE OPERATIONS ENABLED${NC}"
        echo -e "${YELLOW}⚠️  Some operations will result in permanent data loss!${NC}"
        echo ""
    fi

    return 0
}

# Stop Elasticsearch if enabled
stop_elasticsearch() {
    if [ "${TEARDOWN_STOP_ES:-0}" != "1" ]; then
        return 0
    fi

    echo ""
    echo -e "${BLUE}🛑 Stopping Elasticsearch and Kibana...${NC}"

    local project_root="$SCRIPT_DIR/../.."
    local current_dir=$(pwd)
    cd "$project_root"

    if make es-stop; then
        echo -e "${GREEN}✅ Elasticsearch and Kibana stopped${NC}"
    else
        echo -e "${YELLOW}⚠️  Failed to stop Elasticsearch (may not be running)${NC}"
    fi

    cd "$current_dir"
}

# Destroy Elasticsearch data if enabled
destroy_elasticsearch() {
    if [ "${TEARDOWN_DESTROY_ES:-0}" != "1" ]; then
        return 0
    fi

    echo ""
    echo -e "${RED}${BOLD}💣 Destroying Elasticsearch data...${NC}"

    local project_root="$SCRIPT_DIR/../.."
    local current_dir=$(pwd)
    cd "$project_root"

    if make es-destroy; then
        echo -e "${GREEN}✅ Elasticsearch data destroyed${NC}"
    else
        echo -e "${RED}❌ Failed to destroy Elasticsearch data${NC}"
    fi

    cd "$current_dir"
}

# Clean bootstrap files if enabled
clean_bootstrap_files() {
    if [ "${TEARDOWN_CLEAN_BOOTSTRAP:-0}" != "1" ]; then
        return 0
    fi

    echo ""
    echo -e "${BLUE}🧹 Cleaning bootstrap files...${NC}"

    local files_found=false
    for file in /tmp/bootstrap*; do
        if [ -e "$file" ]; then
            files_found=true
            rm -f "$file"
            echo -e "  ✅ Removed: $file"
        fi
    done

    if [ "$files_found" = false ]; then
        echo -e "  ${YELLOW}ℹ️  No bootstrap files found in /tmp${NC}"
    else
        echo -e "${GREEN}✅ Bootstrap files cleaned${NC}"
    fi
}

# Stop kubectl port-forward if enabled
stop_port_forward() {
    if [ "${TEARDOWN_STOP_PORT_FORWARD:-0}" != "1" ]; then
        return 0
    fi

    echo ""
    echo -e "${BLUE}🔌 Stopping kubectl port-forward...${NC}"

    local pid_file="/tmp/localstack_port_forward.pid"

    if [ -f "$pid_file" ]; then
        local pf_pid=$(cat "$pid_file")
        if kill -0 "$pf_pid" 2>/dev/null; then
            kill "$pf_pid" 2>/dev/null
            echo -e "  ✅ Stopped port-forward process (PID: $pf_pid)"
        else
            echo -e "  ${YELLOW}ℹ️  Port-forward process not running (PID: $pf_pid)${NC}"
        fi
        rm -f "$pid_file"
    else
        echo -e "  ${YELLOW}ℹ️  No port-forward PID file found${NC}"
    fi

    echo -e "${GREEN}✅ Port-forward cleanup complete${NC}"
}

# Clean compiled resources if enabled
clean_compiled_resources() {
    if [ "${TEARDOWN_CLEAN_COMPILED_RESOURCES:-0}" != "1" ]; then
        return 0
    fi

    echo ""
    echo -e "${BLUE}🧹 Cleaning compiled resources...${NC}"

    local compiled_dir="$SCRIPT_DIR/compiled-resources"

    if [ -d "$compiled_dir" ]; then
        rm -rf "$compiled_dir"
        echo -e "  ✅ Removed: $compiled_dir"
        echo -e "${GREEN}✅ Compiled resources cleaned${NC}"
    else
        echo -e "  ${YELLOW}ℹ️  Compiled resources directory not found${NC}"
    fi
}

# Prompt user for confirmation
prompt_user_confirmation() {
    echo ""
    read -p "$(echo -e "${YELLOW}${BOLD}Proceed with teardown? (y/N): ${NC}")" -n 1 -r
    echo    # Move to a new line

    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        echo ""
        echo -e "${YELLOW}👋 Teardown cancelled${NC}"
        exit 0
    fi
}

# Perform teardown operations
perform_teardown() {
    echo ""
    echo -e "${PURPLE}${BOLD}🚀 Starting teardown operations${NC}"
    echo -e "${PURPLE}========================================${NC}"

    # Execute operations in logical order
    stop_port_forward
    clean_bootstrap_files
    clean_compiled_resources
    stop_elasticsearch
    destroy_elasticsearch  # Must be after stop_elasticsearch

    echo ""
    echo -e "${PURPLE}========================================${NC}"
    echo -e "${GREEN}${BOLD}✅ Teardown complete!${NC}"
}

# =============================================================================
# Main Script Execution
# =============================================================================

main() {
    echo ""
    echo -e "${PURPLE}${BOLD}🗑️  LocalStack Teardown${NC}"
    echo ""

    # Display teardown plan
    if ! display_teardown_plan; then
        echo ""
        echo -e "${YELLOW}👋 Nothing to do, exiting${NC}"
        exit 0
    fi

    # Prompt for confirmation
    prompt_user_confirmation

    # Perform teardown
    perform_teardown

    echo ""
    echo -e "${CYAN}💡 To restore original .env files, run: ${BOLD}make cx-revert-localstack${NC}"
}

# Run main function
main
