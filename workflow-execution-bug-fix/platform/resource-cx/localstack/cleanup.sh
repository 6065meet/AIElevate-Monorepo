#!/bin/bash

# =============================================================================
# LocalStack Cleanup Script
# =============================================================================
#
# DESCRIPTION:
#   This script performs configurable cleanup of LocalStack resources.
#   It can run in two modes:
#   1. Pre-start cleanup (automatic, before starting LocalStack)
#   2. Manual cleanup (user-initiated, after stopping services)
#
# FEATURES:
#   • Configurable cleanup operations via .env settings
#   • User warnings before destructive operations (manual mode only)
#   • Conditional cleanup based on CLEANUP_* flags
#   • Safe cleanup of background processes
#   • Cross-platform support (macOS and Linux)
#
# CLEANUP OPTIONS (configured in .env):
#   • CLEANUP_DESTROY_ES=1                - Destroy ES data (WARNING: data loss!)
#   • CLEANUP_CLEAN_BOOTSTRAP=1           - Remove /tmp/bootstrap* files
#   • CLEANUP_CLEAN_COMPILED_RESOURCES=1  - Remove compiled-resources directory
#
# USAGE:
#   ./cleanup.sh --pre-start          - Run automatically before starting (no prompts)
#   ./cleanup.sh                      - Run manually with confirmation prompts
#   make cx-cleanup-localstack        - Run via Makefile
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
display_cleanup_plan() {
    echo ""
    echo -e "${PURPLE}${BOLD}🗑️  Cleanup Plan${NC}"
    echo ""

    if ! load_config; then
        echo -e "${RED}❌ Could not load configuration from .env${NC}"
        return 1
    fi

    echo -e "${BLUE}📋 The following operations will be performed:${NC}"
    echo ""

    local has_destructive=false
    local operation_count=0

    # Check each cleanup option and display plan
    if [ "${CLEANUP_STOP_LOCALSTACK:-0}" = "1" ]; then
        echo -e "  ${CYAN}✓${NC} Stop LocalStack AI services (ports 8000, 8001)"
        operation_count=$((operation_count + 1))
    fi

    if [ "${CLEANUP_STOP_ES:-0}" = "1" ]; then
        echo -e "  ${CYAN}✓${NC} Stop Elasticsearch and Kibana containers"
        operation_count=$((operation_count + 1))
    fi

    if [ "${CLEANUP_DESTROY_ES:-0}" = "1" ]; then
        echo -e "  ${RED}⚠${NC}  ${RED}${BOLD}Destroy Elasticsearch data (DESTRUCTIVE!)${NC}"
        has_destructive=true
        operation_count=$((operation_count + 1))
    fi

    if [ "${CLEANUP_CLEAN_BOOTSTRAP:-0}" = "1" ]; then
        echo -e "  ${CYAN}✓${NC} Remove /tmp/bootstrap* files"
        operation_count=$((operation_count + 1))
    fi

    if [ "${CLEANUP_STOP_PORT_FORWARD:-0}" = "1" ]; then
        echo -e "  ${CYAN}✓${NC} Stop kubectl port-forward process"
        operation_count=$((operation_count + 1))
    fi

    if [ "${CLEANUP_CLEAN_COMPILED_RESOURCES:-0}" = "1" ]; then
        echo -e "  ${CYAN}✓${NC} Remove compiled-resources directory"
        operation_count=$((operation_count + 1))
    fi

    echo ""

    if [ $operation_count -eq 0 ]; then
        echo -e "${YELLOW}⚠️  No cleanup operations are enabled in .env${NC}"
        echo -e "  💡 Set CLEANUP_* options in .env to enable cleanup operations"
        return 1
    fi

    if [ "$has_destructive" = true ]; then
        echo -e "${RED}${BOLD}⚠️  WARNING: DESTRUCTIVE OPERATIONS ENABLED${NC}"
        echo -e "${YELLOW}⚠️  Some operations will result in permanent data loss!${NC}"
        echo ""
        # Return 2 to indicate destructive operations detected
        return 2
    fi

    return 0
}

# Stop LocalStack AI services if enabled
stop_localstack_services() {
    if [ "${CLEANUP_STOP_LOCALSTACK:-0}" != "1" ]; then
        return 0
    fi

    echo ""
    echo -e "${BLUE}🛑 Stopping LocalStack AI services (ports 8000, 8001)...${NC}"

    # Find processes listening on ports 8000 and 8001
    local pids_8000=$(lsof -ti :8000 2>/dev/null || true)
    local pids_8001=$(lsof -ti :8001 2>/dev/null || true)
    local pids=$(echo "$pids_8000 $pids_8001" | tr ' ' '\n' | grep -v '^$' | sort -u | tr '\n' ' ')
    
    # Remove any empty values (handled above with grep -v '^$')
    # (no further cleanup needed)

    if [ -z "$pids" ]; then
        echo -e "${GREEN}✅ No LocalStack services found running on ports 8000, 8001${NC}"
        return 0
    fi

    echo -e "${CYAN}Found processes using ports 8000/8001: $pids${NC}"
    
    local stopped_count=0
    for pid in $pids; do
        # Get process info for logging
        local proc_info=$(ps -p "$pid" -o comm= 2>/dev/null || echo "unknown")
        echo -e "${CYAN}  Attempting to stop PID $pid ($proc_info)...${NC}"
        
        if kill "$pid" 2>/dev/null; then
            echo -e "  ${GREEN}✓${NC} Sent termination signal to PID $pid"
            stopped_count=$((stopped_count + 1))
        else
            echo -e "  ${YELLOW}⚠${NC}  Could not stop PID $pid (may require elevated permissions)"
        fi
    done

    if [ "$stopped_count" -gt 0 ]; then
        # Give processes time to shut down gracefully
        echo -e "${CYAN}Waiting for services to shut down...${NC}"
        sleep 2
        
        # Check if ports are now free
        local remaining_8000=$(lsof -ti :8000 2>/dev/null | wc -l | tr -d ' ')
        local remaining_8001=$(lsof -ti :8001 2>/dev/null | wc -l | tr -d ' ')
        local remaining=$((remaining_8000 + remaining_8001))
        
        if [ "$remaining" -eq 0 ]; then
            echo -e "${GREEN}✅ All LocalStack services stopped successfully${NC}"
        else
            echo -e "${YELLOW}⚠️  Some processes may still be running on ports 8000/8001${NC}"
        fi
    else
        echo -e "${YELLOW}⚠️  No services were stopped${NC}"
    fi
}

# Stop Elasticsearch if enabled
stop_elasticsearch() {
    if [ "${CLEANUP_STOP_ES:-0}" != "1" ]; then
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
    if [ "${CLEANUP_DESTROY_ES:-0}" != "1" ]; then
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
    if [ "${CLEANUP_CLEAN_BOOTSTRAP:-0}" != "1" ]; then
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
    if [ "${CLEANUP_STOP_PORT_FORWARD:-0}" != "1" ]; then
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
# =============================================================================

clean_compiled_resources() {
    if [ "${CLEANUP_CLEAN_COMPILED_RESOURCES:-0}" != "1" ]; then
        return 0
    fi

    echo ""
    echo -e "${CYAN}Cleaning compiled resources...${NC}"

    local target_dir="./localstack/compiled-resources"

    if [ ! -d "$target_dir" ]; then
        echo -e "${YELLOW}⚠️  Directory not found: $target_dir${NC}"
        return 0
    fi

    # Remove all files in the directory but keep the directory itself
    if rm -rf "${target_dir:?}"/* 2>/dev/null; then
        echo -e "${GREEN}✓ Cleaned compiled resources${NC}"
    else
        echo -e "${YELLOW}⚠️  Failed to clean compiled resources${NC}"
    fi
}

# Prompt user for confirmation
prompt_user_confirmation() {
    echo ""
    read -p "$(echo -e "${YELLOW}${BOLD}Proceed with cleanup? (y/N): ${NC}")" -n 1 -r
    echo    # Move to a new line

    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        echo ""
        echo -e "${YELLOW}👋 Cleanup cancelled${NC}"
        exit 0
    fi
}

# Perform teardown operations
perform_cleanup() {
    echo ""
    echo -e "${PURPLE}${BOLD}🚀 Starting cleanup operations${NC}"
    echo -e "${PURPLE}========================================${NC}"

    # Execute operations in logical order
    stop_localstack_services  # Stop LocalStack AI services first
    stop_port_forward
    clean_bootstrap_files
    clean_compiled_resources
    stop_elasticsearch
    destroy_elasticsearch  # Must be after stop_elasticsearch

    echo ""
    echo -e "${PURPLE}========================================${NC}"
    echo -e "${GREEN}${BOLD}✅ Cleanup complete!${NC}"
}

# =============================================================================
# Main Script Execution
# =============================================================================

main() {
    local pre_start_mode=0
    
    # Check for --pre-start flag
    if [ "$1" = "--pre-start" ]; then
        pre_start_mode=1
    fi
    
    if [ "$pre_start_mode" = "1" ]; then
        echo ""
        echo -e "${PURPLE}${BOLD}🧹 Pre-Start Cleanup${NC}"
        echo ""
    else
        echo ""
        echo -e "${PURPLE}${BOLD}🗑️  LocalStack Cleanup${NC}"
        echo ""
    fi

    # Display cleanup plan
    display_cleanup_plan
    local plan_result=$?
    
    # Handle different return codes from display_cleanup_plan
    if [ $plan_result -eq 1 ]; then
        # No operations configured
        if [ "$pre_start_mode" = "0" ]; then
            echo ""
            echo -e "${YELLOW}👋 Nothing to do, exiting${NC}"
        fi
        exit 0
    fi
    
    local has_destructive=false
    if [ $plan_result -eq 2 ]; then
        # Destructive operations detected
        has_destructive=true
    fi

    # Prompt for confirmation:
    # - Always prompt in manual mode
    # - In pre-start mode, only prompt if there are destructive operations
    if [ "$pre_start_mode" = "0" ] || [ "$has_destructive" = true ]; then
        prompt_user_confirmation
    fi

    # Perform cleanup
    perform_cleanup

    if [ "$pre_start_mode" = "0" ]; then
        echo ""
        echo -e "${CYAN}💡 To restore original .env files, run: ${BOLD}make cx-revert-localstack${NC}"
    fi
}

# Run main function
main "$@"
