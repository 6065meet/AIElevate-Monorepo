#!/bin/bash

# =============================================================================
# Ailevate LocalStack Startup Script
# =============================================================================
#
# DESCRIPTION:
#   This script sets up and starts the Ailevate local development stack (LocalStack),
#   which includes AI services, Elasticsearch, and optional CX services for local
#   development and testing.
#
# FEATURES:
#   • Comprehensive prerequisites validation (commands, ports, make targets)
#   • Conditional service startup based on configuration flags
#   • Smart environment configuration with override support
#   • Automatic kubectl port-forwarding for service connections
#   • Cross-platform port checking (lsof, netstat, ss)
#   • Color-coded output for better user experience
#
# SERVICES MANAGED:
#   • AI Gateway (service-ai-gateway) - Port 8000
#   • AI Data Service (service-ai-data) - Port 8001
#   • Elasticsearch & Kibana - Ports 9200, 5601 (optional)
#   • CX Services Stack (optional)
#   • Connection Manager Port-Forward - Port 8003 (optional)
#
# CONFIGURATION:
#   Configuration is controlled via resource-cx/localstack/.env file with these flags:
#   • START_ES=1                               - Start Elasticsearch/Kibana
#   • START_CX_SERVICES=1                      - Start CX services stack
#   • START_CONNECTION_MANAGER_PORT_FORWARD=1  - Start kubectl port-forwarding
#   • INSTALL_AI_SERVICES_DEPS=1              - Install AI services dependencies
#   • APPLY_BOOTSTRAP=1                        - Apply bootstrap configuration after startup
#
# ENVIRONMENT OVERRIDE SYSTEM:
#   Developers can create .env.localstack.override files in service directories
#   to customize settings without modifying versioned files:
#   • service-ai-gateway/.env.localstack.override
#   • service-ai-data/.env.localstack.override
#
#   Required customization for service-ai-data:
#   LOCAL_ADMIN_EMAIL must be set to your email address in service-ai-data/.env.localstack.override
#   (script will fail if default change.me@ailevate.com is still used)
#
# PREREQUISITES:
#   Required tools: docker, make, npm, curl
#   Optional tools: kubectl (only if port-forwarding enabled)
#   Required ports: 8000, 8001 (always), plus conditional ports based on config
#   Make targets: Validated based on enabled services
#
# USAGE:
#   ./start.sh                    - Start with current configuration
#   make cx-start-localstack      - Start via Makefile (current config)
#   make cx-revert-localstack     - Restore original configs and cleanup
#
# SEED SYSTEM:
#   The seed system allows you to customize the resources loaded into LocalStack:
#   1. Base resources (mappings & seed_data) are copied from service-ai-data/app/resources
#   2. Seed-specific resources are merged from resource-cx/localstack/partial-resources/{BOOTSTRAP_SEED_DATA}
#   3. Final resources are placed in resource-cx/localstack/compiled-resources
#   Configure BOOTSTRAP_SEED_DATA in .env to specify which seed to use
#
# BOOTSTRAP SYSTEM:
#   After LocalStack starts, the bootstrap process can automatically configure the product:
#   • Set APPLY_BOOTSTRAP=1 in .env to enable
#   • Sends configuration to service-ai-data's /api/v1/product-setup/config/apply endpoint
#   • Uses admin email from service-ai-data/.env (LOCAL_ADMIN_EMAIL)
#   • Configures Elasticsearch connection and initializes the system
#
# FILES MODIFIED:
#   • service-ai-gateway/.env     - Backed up to .env.original, replaced with LocalStack config
#   • service-ai-data/.env        - Backed up to .env.original, replaced with LocalStack config
#
# CLEANUP:
#   Use 'make cx-revert-localstack' from project root to restore original configurations
#   and stop background processes.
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
ES_STARTED=false

# =============================================================================
# Configuration Constants
# =============================================================================

# Service Ports
readonly AI_GATEWAY_PORT=8000
readonly AI_DATA_PORT=8001
readonly ES_PORT=9200
readonly KIBANA_PORT=5601
readonly CONNECTION_MANAGER_PORT=8003

# Elasticsearch Configuration
readonly ES_HOST="http://localhost:${ES_PORT}"
readonly ES_USER="elastic"
readonly ES_PASS="verySecure123!"

# API Endpoints
readonly AI_DATA_BASE_URL="http://localhost:${AI_DATA_PORT}"
readonly PRODUCT_SETUP_CONFIG_ENDPOINT="${AI_DATA_BASE_URL}/api/v1/product-setup/config"
readonly PRODUCT_SETUP_STATUS_ENDPOINT="${AI_DATA_BASE_URL}/api/v1/product-setup/status"

# Polling Configuration
readonly POLL_INTERVAL=7  # seconds between checks
readonly ES_POLL_MAX_ATTEMPTS=30  # 30 * 7 = 210 seconds (3.5 minutes)
readonly SERVICE_POLL_MAX_ATTEMPTS=20  # 20 * 7 = 140 seconds
readonly BOOTSTRAP_POLL_MAX_ATTEMPTS=30  # 30 * 7 = 210 seconds (3.5 minutes)

# Service Names (for iteration)
readonly SERVICES=("service-ai-gateway" "service-ai-data")

# Default Email
readonly DEFAULT_EMAIL="change.me@ailevate.com"

# =============================================================================
# Functions
# =============================================================================

# =============================================================================
# Scenario Management Functions
# =============================================================================

# List available scenario templates
list_scenarios() {
    echo -e "${BLUE}📋 Available LocalStack scenarios:${NC}"
    echo ""

    local scenario_count=0
    for template in "$SCRIPT_DIR"/.env.template.*; do
        if [ -f "$template" ]; then
            local scenario_name=$(basename "$template" | sed 's/^\.env\.template\.//')
            scenario_count=$((scenario_count + 1))
            echo -e "  ${CYAN}$scenario_count.${NC} $scenario_name"

            # Show brief description from first comment line in template
            local description=$(grep "^# This scenario" "$template" | head -n 1 | sed 's/^# //')
            if [ -n "$description" ]; then
                echo -e "     ${YELLOW}→${NC} $description"
            fi
            echo ""
        fi
    done

    if [ $scenario_count -eq 0 ]; then
        echo -e "  ${YELLOW}No scenario templates found${NC}"
        echo ""
        return 1
    fi

    return 0
}

# Select and apply a scenario template
# Args: $1 = optional scenario name (from command line)
select_scenario() {
    local scenario_arg="$1"

    # Check if scenarios exist
    local scenarios=()
    for template in "$SCRIPT_DIR"/.env.template.*; do
        if [ -f "$template" ]; then
            scenarios+=("$template")
        fi
    done

    if [ ${#scenarios[@]} -eq 0 ]; then
        echo -e "${YELLOW}⚠️  No scenario templates found${NC}"
        echo -e "  💡 Using default .env.template configuration"
        return 0
    fi

    # If scenario provided via command line, apply it directly
    if [ -n "$scenario_arg" ]; then
        # Check if it's "default"
        if [ "$scenario_arg" = "default" ]; then
            if [ -f "$SCRIPT_DIR/.env.template" ]; then
                cp "$SCRIPT_DIR/.env.template" "$SCRIPT_DIR/.env"
                echo -e "${GREEN}✅ Reset to default .env.template configuration${NC}"
                return 0
            else
                echo -e "${RED}❌ .env.template not found${NC}"
                return 1
            fi
        fi

        # Try to find matching scenario template
        local template_path="$SCRIPT_DIR/.env.template.$scenario_arg"
        if [ -f "$template_path" ]; then
            echo -e "${BLUE}📝 Applying scenario: ${BOLD}$scenario_arg${NC}"
            cp "$template_path" "$SCRIPT_DIR/.env"
            echo -e "${GREEN}✅ Scenario applied successfully${NC}"
            return 0
        else
            echo -e "${RED}❌ Scenario not found: $scenario_arg${NC}"
            echo -e "${YELLOW}💡 Available scenarios:${NC}"
            for template in "${scenarios[@]}"; do
                local name=$(basename "$template" | sed 's/^\.env\.template\.//')
                echo -e "  • $name"
            done
            return 1
        fi
    fi

    # Interactive selection if no command-line argument
    echo ""
    echo -e "${PURPLE}${BOLD}🎯 LocalStack Scenario Selection${NC}"
    echo ""

    list_scenarios

    echo -e "${CYAN}💡 Options:${NC}"
    echo -e "  • Enter a number to select a scenario"
    echo -e "  • Press Enter to use current .env configuration"
    echo -e "  • Type 'default' to reset to .env.template"
    echo ""

    read -p "$(echo -e "${GREEN}Your choice: ${NC}")" -r choice

    # If empty, use existing .env
    if [ -z "$choice" ]; then
        echo -e "${BLUE}ℹ️  Using existing .env configuration${NC}"
        return 0
    fi

    # If "default", copy .env.template
    if [ "$choice" = "default" ]; then
        if [ -f "$SCRIPT_DIR/.env.template" ]; then
            cp "$SCRIPT_DIR/.env.template" "$SCRIPT_DIR/.env"
            echo -e "${GREEN}✅ Reset to default .env.template configuration${NC}"
            return 0
        else
            echo -e "${RED}❌ .env.template not found${NC}"
            return 1
        fi
    fi

    # If number, select scenario
    if [[ "$choice" =~ ^[0-9]+$ ]] && [ "$choice" -ge 1 ] && [ "$choice" -le ${#scenarios[@]} ]; then
        local selected_template="${scenarios[$((choice - 1))]}"
        local scenario_name=$(basename "$selected_template" | sed 's/^\.env\.template\.//')

        echo -e "${BLUE}📝 Applying scenario: ${BOLD}$scenario_name${NC}"
        cp "$selected_template" "$SCRIPT_DIR/.env"
        echo -e "${GREEN}✅ Scenario applied successfully${NC}"
        return 0
    else
        echo -e "${RED}❌ Invalid choice${NC}"
        return 1
    fi
}

# =============================================================================
# Utility Functions
# =============================================================================

# Extract a field from JSON response (simple grep/sed based parser)
# Args: $1 = JSON string, $2 = field name
extract_json_field() {
    local json="$1"
    local field="$2"
    echo "$json" | grep -o "\"$field\": *\"[^\"]*\"" | sed "s/\"$field\": *\"\(.*\)\"/\1/"
}

# Extract a field that can be null or string
# Args: $1 = JSON string, $2 = field name
extract_json_field_or_null() {
    local json="$1"
    local field="$2"
    echo "$json" | grep -o "\"$field\": *\(null\|\"[^\"]*\"\)" | sed "s/\"$field\": *\(null\|\"\(.*\)\"\)/\2/"
}

# Generic polling function for HTTP endpoints
# Args:
#   $1 = endpoint URL
#   $2 = max attempts
#   $3 = interval (seconds)
#   $4 = description (for logging)
#   $5 = curl extra args (optional)
# Returns: 0 on success, 1 on timeout
poll_http_endpoint() {
    local endpoint="$1"
    local max_attempts="$2"
    local interval="$3"
    local description="$4"
    local curl_args="${5:-}"
    local attempt=0

    echo -e "${BLUE}⏳ Waiting for $description to be ready...${NC}"

    while [ $attempt -lt $max_attempts ]; do
        if curl --silent --fail $curl_args --output /dev/null "$endpoint" 2>/dev/null; then
            echo -e "${GREEN}✅ $description is ready!${NC}"
            return 0
        fi

        attempt=$((attempt + 1))
        # Show progress every 2-3 attempts
        local progress_interval=$((max_attempts > 20 ? 3 : 2))
        if [ $((attempt % progress_interval)) -eq 0 ]; then
            echo -e "${YELLOW}  Still waiting for $description... ($((attempt * interval))s)${NC}"
        fi
        sleep "$interval"
    done

    echo -e "${RED}❌ $description did not become ready after $((max_attempts * interval)) seconds${NC}"
    return 1
}

# Display a prominent error box
# Args: $1 = title, $2 = error message
display_error_box() {
    local title="$1"
    local message="$2"

    echo -e "${RED}╔════════════════════════════════════════════════════════════════════════════╗${NC}"
    echo -e "${RED}║ ❌ $(printf '%-73s' "$title")║${NC}"
    echo -e "${RED}╚════════════════════════════════════════════════════════════════════════════╝${NC}"
    echo -e "${YELLOW}Error:${NC}"
    echo -e "${RED}$message${NC}"
    echo ""
}

# =============================================================================
# Configuration Functions
# =============================================================================

# Load configuration from .env file with .env.template taking precedence
load_config() {
    local config_loaded=false

    # First load .env.template if it exists (base defaults)
    if [ -f "$SCRIPT_DIR/.env.template" ]; then
        source "$SCRIPT_DIR/.env.template"
        config_loaded=true
    fi

    # Then load .env if it exists (user overrides take precedence)
    if [ -f "$SCRIPT_DIR/.env" ]; then
        source "$SCRIPT_DIR/.env"
        config_loaded=true
    fi

    # Auto-adjust APPLY_BOOTSTRAP if START_ES is disabled
    # Bootstrap requires Elasticsearch to function
    if [ "$START_ES" != "1" ] && [ "$APPLY_BOOTSTRAP" = "1" ]; then
        echo -e "${YELLOW}⚠️  APPLY_BOOTSTRAP disabled automatically (requires START_ES=1)${NC}" >&2
        APPLY_BOOTSTRAP=0
    fi

    if [ "$config_loaded" = true ]; then
        return 0
    else
        return 1
    fi
}

# Check if a port is available (returns 0 if available, 1 if in use)
check_port() {
    local port=$1

    # Method 1: Try lsof (works on macOS and Linux)
    if command -v lsof &> /dev/null; then
        if lsof -i :$port &> /dev/null; then
            return 1  # Port in use
        fi
    # Method 2: Try netstat (fallback for systems without lsof)
    elif command -v netstat &> /dev/null; then
        if netstat -an 2>/dev/null | grep -q ":$port "; then
            return 1  # Port in use
        fi
    # Method 3: Try ss (Linux systems)
    elif command -v ss &> /dev/null; then
        if ss -ln 2>/dev/null | grep -q ":$port "; then
            return 1  # Port in use
        fi
    else
        echo -e "  ${YELLOW}⚠️  Cannot check port $port (no suitable command found)${NC}"
        return 0  # Assume available if can't check
    fi

    return 0  # Port available
}

# =============================================================================
# Prerequisite Validation Functions
# =============================================================================

# Check required and optional commands
check_required_commands() {
    local check_port_forward="$1"
    local all_ok=true

    echo -e "${BLUE}🛠️  Checking required commands...${NC}"

    local required_commands=("docker" "make" "npm" "curl")
    for cmd in "${required_commands[@]}"; do
        if command -v "$cmd" &> /dev/null; then
            echo -e "  ✅ $cmd is installed"
        else
            echo -e "  ${RED}❌ $cmd is NOT installed${NC}"
            all_ok=false
        fi
    done

    # Check kubectl only if needed for port-forwarding
    if [ "$check_port_forward" = true ]; then
        if command -v kubectl &> /dev/null; then
            echo -e "  ✅ kubectl is installed"
        else
            echo -e "  ${RED}❌ kubectl is NOT installed${NC}"
            echo -e "    💡 kubectl is needed for port-forwarding service-ai-connection-manager"
            all_ok=false
        fi
    fi

    # Check for docker compose (newer syntax) or docker-compose (legacy)
    if docker compose version &> /dev/null; then
        echo -e "  ✅ docker compose is available"
    elif command -v docker-compose &> /dev/null; then
        echo -e "  ✅ docker-compose is available"
    else
        echo -e "  ${RED}❌ docker compose/docker-compose is NOT available${NC}"
        all_ok=false
    fi
    echo ""

    [ "$all_ok" = true ] && return 0 || return 1
}

# Check Docker daemon status
check_docker_daemon() {
    echo -e "${BLUE}🐳 Checking Docker daemon...${NC}"
    if docker info &> /dev/null; then
        echo -e "  ✅ Docker daemon is running"
        echo ""
        return 0
    else
        echo -e "  ${RED}❌ Docker daemon is NOT running${NC}"
        echo ""
        return 1
    fi
}

# Check .env.localstack template files
check_template_files() {
    local project_root="$1"
    local all_ok=true

    echo -e "${BLUE}📁 Checking .env.localstack templates...${NC}"

    for service in "${SERVICES[@]}"; do
        local full_path="$project_root/$service/.env.localstack"
        if [ -f "$full_path" ]; then
            echo -e "  ✅ $service/.env.localstack exists"
        else
            echo -e "  ${RED}❌ $service/.env.localstack is missing${NC}"
            all_ok=false
        fi
    done
    echo ""

    [ "$all_ok" = true ] && return 0 || return 1
}

# Check LOCAL_ADMIN_EMAIL configuration
check_email_configuration() {
    local project_root="$1"
    local all_ok=true

    echo -e "${BLUE}📧 Checking LOCAL_ADMIN_EMAIL configuration...${NC}"

    # Only check service-ai-data (the only service that requires LOCAL_ADMIN_EMAIL)
    local service="service-ai-data"
    local service_dir="$project_root/$service"
    local localstack_file="$service_dir/.env.localstack"
    local override_file="$service_dir/.env.localstack.override"

    # Check final email value (override takes precedence)
    local final_email=""
    if [ -f "$override_file" ]; then
        final_email=$(grep "^LOCAL_ADMIN_EMAIL=" "$override_file" 2>/dev/null | cut -d'=' -f2- | tr -d '"')
    fi

    # If not in override, check main file
    if [ -z "$final_email" ] && [ -f "$localstack_file" ]; then
        final_email=$(grep "^LOCAL_ADMIN_EMAIL=" "$localstack_file" 2>/dev/null | cut -d'=' -f2- | tr -d '"')
    fi

    # Only check if service actually has the default email that needs changing
    if [ "$final_email" = "$DEFAULT_EMAIL" ]; then
        echo -e "  ${RED}❌ $service uses default email that needs changing: $final_email${NC}"
        echo -e "    💡 Create $service/.env.localstack.override with: LOCAL_ADMIN_EMAIL=your.email@ailevate.com"
        all_ok=false
    elif [ -n "$final_email" ]; then
        echo -e "  ✅ $service has email configured: $final_email"
    fi

    echo ""

    [ "$all_ok" = true ] && return 0 || return 1
}

# Check port availability based on enabled services
check_port_availability() {
    local check_es="$1"
    local check_port_forward="$2"
    local all_ok=true

    echo -e "${BLUE}🔌 Checking port availability...${NC}"

    # Always check core LocalStack service ports
    local always_required_ports=("$AI_GATEWAY_PORT" "$AI_DATA_PORT")

    for port in "${always_required_ports[@]}"; do
        if check_port "$port"; then
            echo -e "  ✅ Port $port is available"
        else
            echo -e "  ${RED}❌ Port $port is already in use${NC}"
            all_ok=false
        fi
    done

    # Check Elasticsearch ports only if START_ES=1
    if [ "$check_es" = true ]; then
        local es_ports=("$ES_PORT" "$KIBANA_PORT")
        for port in "${es_ports[@]}"; do
            if check_port "$port"; then
                echo -e "  ✅ Port $port is available (Elasticsearch/Kibana will start)"
            else
                # If cleanup is configured to stop/destroy ES, the port will be freed
                if [ "${CLEANUP_STOP_ES:-0}" = "1" ] || [ "${CLEANUP_DESTROY_ES:-0}" = "1" ]; then
                    echo -e "  ${YELLOW}⚠️  Port $port is in use, but cleanup will free it (CLEANUP_STOP_ES or CLEANUP_DESTROY_ES enabled)${NC}"
                else
                    echo -e "  ${RED}❌ Port $port is already in use (required for Elasticsearch/Kibana) (use 'make es-destroy' to free it)${NC}"
                    all_ok=false
                fi
            fi
        done
    fi

    # Check port 8003 only if START_CONNECTION_MANAGER_PORT_FORWARD=1
    if [ "$check_port_forward" = true ]; then
        if check_port "$CONNECTION_MANAGER_PORT"; then
            echo -e "  ✅ Port $CONNECTION_MANAGER_PORT is available (will start port-forward)"
        else
            # If cleanup is configured to stop port-forward, the port will be freed
            if [ "${CLEANUP_STOP_PORT_FORWARD:-0}" = "1" ]; then
                echo -e "  ${YELLOW}⚠️  Port $CONNECTION_MANAGER_PORT is in use, but cleanup will free it (CLEANUP_STOP_PORT_FORWARD enabled)${NC}"
            else
                echo -e "  ${RED}❌ Port $CONNECTION_MANAGER_PORT is already in use (required for connection manager port-forward)${NC}"
                all_ok=false
            fi
        fi
    fi
    echo ""

    [ "$all_ok" = true ] && return 0 || return 1
}

# Check Makefile targets based on enabled services
check_makefile_targets() {
    local check_es="$1"
    local check_cx_services="$2"
    local check_ai_deps="$3"
    local check_ai_generate_es="$4"
    local project_root="$5"
    local all_ok=true

    echo -e "${BLUE}📋 Checking Makefile targets...${NC}"
    local current_dir=$(pwd)
    cd "$project_root"

    # Check ES targets only if START_ES=1
    if [ "$check_es" = true ]; then
        local es_targets=("es-start" "es-stop")
        for target in "${es_targets[@]}"; do
            if make -n "$target" &> /dev/null; then
                echo -e "  ✅ Make target '$target' exists"
            else
                echo -e "  ${RED}❌ Make target '$target' not found (required for Elasticsearch)${NC}"
                all_ok=false
            fi
        done
    fi

    # Check CX target only if START_CX_SERVICES=1
    if [ "$check_cx_services" = true ]; then
        if make -n "cx-start-dev" &> /dev/null; then
            echo -e "  ✅ Make target 'cx-start-dev' exists"
        else
            echo -e "  ${RED}❌ Make target 'cx-start-dev' not found (required for CX services)${NC}"
            all_ok=false
        fi
    fi

    # Check AI install target only if INSTALL_AI_SERVICES_DEPS=1
    if [ "$check_ai_deps" = true ]; then
        if make -n "ai-install" &> /dev/null; then
            echo -e "  ✅ Make target 'ai-install' exists"
        else
            echo -e "  ${RED}❌ Make target 'ai-install' not found (required for AI dependencies)${NC}"
            all_ok=false
        fi
    fi

    # Check AI generate ES mapping target if GENERATE_AI_ES_MAPPING=1
    if [ "$check_ai_generate_es" = true ]; then
        if make -n "ai-generate-es-mapping" &> /dev/null; then
            echo -e "  ✅ Make target 'ai-generate-es-mapping' exists"
        else
            echo -e "  ${RED}❌ Make target 'ai-generate-es-mapping' not found (required for AI ES mapping generation)${NC}"
            all_ok=false
        fi
    fi

    cd "$current_dir"
    echo ""

    [ "$all_ok" = true ] && return 0 || return 1
}

# Check if all prerequisites are satisfied (main orchestrator)
check_prerequisites() {
    echo ""
    echo -e "${PURPLE}${BOLD}🔍 Checking Prerequisites${NC}"
    echo ""

    local prerequisites_met=true
    local project_root="$SCRIPT_DIR/../.."

    # Load configuration first to determine what services will be started
    local check_es=false
    local check_port_forward=false
    local check_cx_services=false
    local check_ai_deps=false
    local check_ai_generate_es=false

    if load_config; then
        [ "$START_ES" = "1" ] && check_es=true
        [ "$START_CONNECTION_MANAGER_PORT_FORWARD" = "1" ] && check_port_forward=true
        [ "$START_CX_SERVICES" = "1" ] && check_cx_services=true
        [ "$INSTALL_AI_SERVICES_DEPS" = "1" ] && check_ai_deps=true
        [ "$GENERATE_AI_ES_MAPPING" = "1" ] && check_ai_generate_es=true
    fi

    # Run all prerequisite checks
    check_required_commands "$check_port_forward" || prerequisites_met=false
    check_docker_daemon || prerequisites_met=false
    check_template_files "$project_root" || prerequisites_met=false
    check_email_configuration "$project_root" || prerequisites_met=false
    check_port_availability "$check_es" "$check_port_forward" || prerequisites_met=false
    check_makefile_targets "$check_es" "$check_cx_services" "$check_ai_deps" "$check_ai_generate_es" "$project_root" || prerequisites_met=false

    # Final result
    if [ "$prerequisites_met" = true ]; then
        echo -e "${GREEN}${BOLD}🎉 All prerequisites are satisfied!${NC}"
        return 0
    else
        echo -e "${RED}${BOLD}❌ Some prerequisites are not met${NC}"
        echo -e "${YELLOW}💡 Please fix the issues above before continuing${NC}"
        return 1
    fi
}

# Backup existing .env files and setup LocalStack configurations
setup_localstack_env() {
    echo ""
    echo -e "${PURPLE}${BOLD}🔄 Setting up LocalStack environment configurations${NC}"
    echo ""

    local project_root="$SCRIPT_DIR/../.."

    for service in "${SERVICES[@]}"; do
        local service_dir="$project_root/$service"
        local env_file="$service_dir/.env"
        local localstack_file="$service_dir/.env.localstack"
        local backup_file="$service_dir/.env.original"

        echo -e "${BLUE}📁 Processing $service...${NC}"

        # Check if .env.localstack exists
        if [ ! -f "$localstack_file" ]; then
            echo -e "  ${RED}❌ Missing $localstack_file${NC}"
            continue
        fi

        # Backup existing .env if it exists
        if [ -f "$env_file" ]; then
            if [ -f "$backup_file" ]; then
                echo -e "  ${YELLOW}⚠️  Backup already exists, skipping backup${NC}"
            else
                cp "$env_file" "$backup_file"
                echo -e "  ✅ Backed up .env to .env.original"
            fi
        fi

        # Merge configurations: LocalStack variables override existing ones, but preserve others
        local temp_file="$service_dir/.env.tmp"

        # Start with LocalStack configuration
        cp "$localstack_file" "$temp_file"

        # Check for .env.localstack.override and merge if present
        local override_file="$service_dir/.env.localstack.override"
        if [ -f "$override_file" ]; then
            echo -e "  🔄 Found .env.localstack.override, merging..."

            # First, collect unique variable assignments (last occurrence wins)
            declare -A override_vars
            while IFS= read -r line || [ -n "$line" ]; do
                # Skip empty lines and comments
                if [[ -z "$line" || "$line" =~ ^[[:space:]]*# ]]; then
                    continue
                fi

                # If it's a variable assignment, store it (overwrites previous if duplicate)
                if [[ "$line" =~ ^([^=]+)= ]]; then
                    local var_name="${BASH_REMATCH[1]}"
                    override_vars["$var_name"]="$line"
                fi
            done < "$override_file"

            # Now apply unique overrides to temp file
            for var_name in "${!override_vars[@]}"; do
                # Remove existing line with this variable name (cross-platform compatible)
                if [[ "$OSTYPE" == "darwin"* ]]; then
                    sed -i '' "/^${var_name}=/d" "$temp_file"
                else
                    sed -i "/^${var_name}=/d" "$temp_file"
                fi
                # Add the override line
                echo "${override_vars[$var_name]}" >> "$temp_file"
                echo -e "    ✅ Override applied: $var_name"
            done
        fi

        # If original .env exists, add any variables not in LocalStack config
        if [ -f "$env_file" ]; then
            # Get list of variable names from LocalStack config (only uncommented lines)
            local localstack_vars=$(grep -v '^#' "$localstack_file" | grep '=' | cut -d'=' -f1 | sort)

            # Process each line from existing .env
            while IFS= read -r line || [ -n "$line" ]; do
                # Skip empty lines and comments
                if [[ -z "$line" || "$line" =~ ^[[:space:]]*# ]]; then
                    continue
                fi

                # Extract variable name
                if [[ "$line" =~ ^([^=]+)= ]]; then
                    local var_name="${BASH_REMATCH[1]}"

                    # Check if this variable is NOT in LocalStack config
                    if ! echo "$localstack_vars" | grep -q "^$var_name$"; then
                        # Add this variable to the temp file
                        echo "$line" >> "$temp_file"
                        echo -e "    ✅ Preserved existing variable: $var_name"
                    fi
                fi
            done < "$env_file"
        fi

        # Replace .env with merged configuration
        mv "$temp_file" "$env_file"
        echo -e "  ✅ Applied LocalStack configuration (merged with existing variables)"
    done

    echo ""
    echo -e "${GREEN}✅ LocalStack environment setup complete${NC}"
}

# Prompt user for confirmation
prompt_user_confirmation() {
    echo -e "${BOLD}${YELLOW}🤔 Ready to launch LocalStack?${NC}"
    echo ""
    echo -e "${CYAN}📋 What will happen when you proceed:${NC}"
    echo -e "  • Your current .env files will be backed up to .env.original"
    echo -e "  • LocalStack configurations will be applied to .env files"

    # Show appropriate message based on configuration
    if load_config && [ "$START_CONNECTION_MANAGER_PORT_FORWARD" = "1" ]; then
        echo -e "  • kubectl port-forward will be started for connection manager on port 8003"
    fi

    echo -e "  • Services will be started with LocalStack settings"
    echo -e "  • Use ${BOLD}make cx-revert-localstack${NC} to restore original configs"
    echo ""
    read -p "$(echo -e "${GREEN}Continue with LocalStack setup? (y/N): ${NC}")" -n 1 -r
    echo    # Move to a new line

    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        echo ""
        echo -e "${YELLOW}👋 LocalStack setup cancelled${NC}"
        exit 0
    fi
}

# Setup .env file from template if it doesn't exist
setup_env_file() {
    if [ ! -f "$SCRIPT_DIR/.env" ] && [ -f "$SCRIPT_DIR/.env.template" ]; then
        echo -e "${YELLOW}📋 .env file not found, copying from .env.template...${NC}"
        cp "$SCRIPT_DIR/.env.template" "$SCRIPT_DIR/.env"
        echo -e "${GREEN}✅ .env file created successfully${NC}"
    fi
}

# Display .env configuration and ES startup info
display_env_config() {
    echo -e "${BLUE}📋 Current LocalStack Configuration (.env.template + .env overrides):${NC}"
    echo ""

    if load_config; then
        # Display the actual merged configuration values
        echo "START_ES=$START_ES"
        echo "START_CX_SERVICES=$START_CX_SERVICES"
        echo "START_CONNECTION_MANAGER_PORT_FORWARD=$START_CONNECTION_MANAGER_PORT_FORWARD"
        echo "INSTALL_AI_SERVICES_DEPS=$INSTALL_AI_SERVICES_DEPS"
        echo "BOOTSTRAP_SEED_DATA=$BOOTSTRAP_SEED_DATA"
        echo "APPLY_BOOTSTRAP=$APPLY_BOOTSTRAP"
        echo ""

        if [ "$START_ES" = "1" ]; then
            echo -e "${GREEN}🔍 Elasticsearch will be started (START_ES=1)${NC}"
        else
            echo -e "${YELLOW}⚠️  Elasticsearch will NOT be started (START_ES=${START_ES:-0})${NC}"
        fi

        if [ "$START_CX_SERVICES" = "1" ]; then
            echo -e "${GREEN}🔍 CX Stack will be started (START_CX_SERVICES=1)${NC}"
        else
            echo -e "${YELLOW}⚠️  CX Stack will NOT be started (START_CX_SERVICES=${START_CX_SERVICES:-0})${NC}"
        fi

        if [ "$INSTALL_AI_SERVICES_DEPS" = "1" ]; then
            echo -e "${GREEN}🔍 AI services dependencies will be installed (INSTALL_AI_SERVICES_DEPS=1)${NC}"
        else
            echo -e "${YELLOW}⚠️  AI services dependencies will NOT be installed (INSTALL_AI_SERVICES_DEPS=${INSTALL_AI_SERVICES_DEPS:-0})${NC}"
        fi

        if [ "$START_CONNECTION_MANAGER_PORT_FORWARD" = "1" ]; then
            echo -e "${GREEN}🔍 Connection manager port-forward will be started (START_CONNECTION_MANAGER_PORT_FORWARD=1)${NC}"
        else
            echo -e "${YELLOW}⚠️  Connection manager port-forward will NOT be started (START_CONNECTION_MANAGER_PORT_FORWARD=${START_CONNECTION_MANAGER_PORT_FORWARD:-0})${NC}"
        fi

        if [ "$APPLY_BOOTSTRAP" = "1" ]; then
            echo -e "${GREEN}🚀 Bootstrap configuration will be applied (APPLY_BOOTSTRAP=1)${NC}"
        else
            echo -e "${YELLOW}⚠️  Bootstrap configuration will NOT be applied (APPLY_BOOTSTRAP=${APPLY_BOOTSTRAP:-0})${NC}"
        fi

        if [ "$GENERATE_AI_ES_MAPPING" = "1" ]; then
            echo -e "${GREEN}🔍 AI Elasticsearch mapping will be generated (GENERATE_AI_ES_MAPPING=1)${NC}"
        else
            echo -e "${YELLOW}⚠️  AI Elasticsearch mapping will NOT be generated (GENERATE_AI_ES_MAPPING=${GENERATE_AI_ES_MAPPING:-0})${NC}"
        fi

        # Show bootstrap seed data configuration
        if [ -n "$BOOTSTRAP_SEED_DATA" ]; then
            local clean_seed_data=$(echo "$BOOTSTRAP_SEED_DATA" | sed 's/^"\(.*\)"$/\1/')
            echo -e "${GREEN}🌱 Bootstrap seed data: $clean_seed_data${NC}"
        else
            echo -e "${YELLOW}⚠️  No bootstrap seed data configured${NC}"
        fi

        # Show teardown configuration
        echo ""
        echo -e "${BLUE}🗑️  Teardown Configuration:${NC}"
        echo "CLEANUP_STOP_LOCALSTACK=${CLEANUP_STOP_LOCALSTACK:-0}"
        echo "CLEANUP_STOP_ES=${CLEANUP_STOP_ES:-0}"
        echo "CLEANUP_DESTROY_ES=${CLEANUP_DESTROY_ES:-0}"
        echo "CLEANUP_CLEAN_BOOTSTRAP=${CLEANUP_CLEAN_BOOTSTRAP:-0}"
        echo "CLEANUP_STOP_PORT_FORWARD=${CLEANUP_STOP_PORT_FORWARD:-0}"
        echo "CLEANUP_CLEAN_COMPILED_RESOURCES=${CLEANUP_CLEAN_COMPILED_RESOURCES:-0}"

        if [ "${CLEANUP_DESTROY_ES:-0}" = "1" ]; then
            echo -e "${RED}⚠️  WARNING: Teardown will destroy ES data (CLEANUP_DESTROY_ES=1)${NC}"
        fi
    else
        echo -e "${RED}❌ No configuration files found${NC}"
    fi
    echo ""
}

# Handle errors and cleanup
handle_error() {
    local error_message="$1"
    echo -e "${RED}❌ Error: $error_message${NC}"

    if [ "$ES_STARTED" = true ]; then
        echo -e "${YELLOW}⚠️  Elasticsearch is still running in the background${NC}"
        echo -e "💡 To stop Elasticsearch later, run: ${BOLD}make es-stop${NC} from the project root"
    fi

    echo -e "${RED}🛑 Stopping script execution${NC}"
    exit 1
}

# Start kubectl port-forward for connection manager if needed
start_connection_manager_port_forward() {
    if load_config && [ "$START_CONNECTION_MANAGER_PORT_FORWARD" = "1" ]; then
            echo -e "${GREEN}🔄 Starting kubectl port-forward for connection manager...${NC}"

        # Start port-forward in background
        kubectl port-forward -n ai svc/service-ai-connection-manager 8003:8000 &>/dev/null &
        local pf_pid=$!

        # Wait a moment and check if it started successfully
        sleep 2
        if kill -0 "$pf_pid" 2>/dev/null; then
            echo -e "${GREEN}✅ kubectl port-forward started (PID: $pf_pid)${NC}"
            echo -e "    💡 Connection manager accessible at localhost:8003"

            # Store PID for potential cleanup
            echo "$pf_pid" > "/tmp/localstack_port_forward.pid"
        else
            echo -e "${RED}❌ Failed to start kubectl port-forward${NC}"
            echo -e "    💡 You may need to manually run: ${BOLD}kubectl port-forward -n ai svc/service-ai-connection-manager 8003:8000${NC}"
        fi
    fi
}

# Start Elasticsearch if START_ES is enabled
start_elasticsearch_if_enabled() {
    if load_config && [ "$START_ES" = "1" ]; then
        echo -e "${GREEN}🔍 START_ES is enabled, starting Elasticsearch...${NC}"
        local current_dir=$(pwd)
        local project_root="$SCRIPT_DIR/../.."
        cd "$project_root"

        if ! make es-start; then
            cd "$current_dir"
            handle_error "Failed to start Elasticsearch with 'make es-start'"
        fi

        ES_STARTED=true
        echo -e "${GREEN}✅ Elasticsearch started successfully${NC}"
        cd "$current_dir"
    fi
}

# Start CX Stack if START_CX_SERVICES is enabled
start_cx_services_if_enabled() {
    if load_config && [ "$START_CX_SERVICES" = "1" ]; then
        echo -e "${GREEN}🔍 START_CX_SERVICES is enabled, starting CX Stack...${NC}"
        local current_dir=$(pwd)
        local project_root="$SCRIPT_DIR/../.."
        cd "$project_root"

        if ! make cx-start-dev; then
            cd "$current_dir"
            handle_error "Failed to start CX Stack with 'make cx-start-dev'"
        fi

        echo -e "${GREEN}✅ CX Stack started successfully${NC}"
        cd "$current_dir"
    fi
}

# Setup seed resources based on BOOTSTRAP_SEED_DATA from .env
setup_seed_resources() {
    echo ""
    echo -e "${PURPLE}${BOLD}🌱 Setting up seed resources${NC}"
    echo ""

    local project_root="$SCRIPT_DIR/../.."
    local source_resources="$project_root/service-ai-data/app/resources"
    local target_resources="$SCRIPT_DIR/compiled-resources"

    # Get seed name from .env
    local seed_name=""
    if load_config; then
        seed_name="$BOOTSTRAP_SEED_DATA"
        # Remove quotes if present
        seed_name=$(echo "$seed_name" | sed 's/^"\(.*\)"$/\1/')
    fi

    if [ -z "$seed_name" ]; then
        echo -e "${YELLOW}⚠️  BOOTSTRAP_SEED_DATA not configured in .env, skipping seed setup${NC}"
        return 0
    fi

    echo -e "${BLUE}📋 Using seed: $seed_name${NC}"

    local partial_resources="$SCRIPT_DIR/partial-resources/$seed_name"

    # Clean and create target directory
    rm -rf "$target_resources"
    mkdir -p "$target_resources"

    # Copy base resources from service-ai-data (mappings and seed_data)
    echo -e "${BLUE}📁 Copying base resources from service-ai-data...${NC}"
    if [ -d "$source_resources" ]; then
        # Use find to ensure we copy all files, including hidden ones (macOS compatible)
        if [ "$(ls -A "$source_resources" 2>/dev/null)" ]; then
            cp -R "$source_resources"/* "$target_resources/" 2>/dev/null || true
            echo -e "  ✅ Copied base resources (mappings and seed_data)"
        else
            echo -e "${YELLOW}⚠️  No files to copy from $source_resources${NC}"
        fi
    else
        echo -e "  ${RED}❌ Source resources directory not found: $source_resources${NC}"
        return 1
    fi

    # Merge partial resources for the specified seed
    echo -e "${BLUE}🔗 Merging partial resources for seed: $seed_name${NC}"
    if [ -d "$partial_resources" ]; then
        # Check if directory has files before copying (macOS compatible)
        if [ "$(ls -A "$partial_resources" 2>/dev/null)" ]; then
            cp -R "$partial_resources"/* "$target_resources/" 2>/dev/null || true
            echo -e "  ✅ Merged seed-specific resources"
        else
            echo -e "${YELLOW}⚠️  No files to merge from $partial_resources${NC}"
        fi
    else
        echo -e "  ${YELLOW}⚠️  Partial resources directory not found: $partial_resources${NC}"
        echo -e "    💡 Create $partial_resources to add seed-specific resources"
    fi

    echo -e "${GREEN}✅ Seed resources setup complete for: $seed_name${NC}"
    echo -e "  📂 Result: compiled-resources/{mappings,seed_data}"
}

install_ai_services_deps_if_enabled() {
    if load_config && [ "$INSTALL_AI_SERVICES_DEPS" = "1" ]; then
        echo -e "${GREEN}🔍 INSTALL_AI_SERVICES_DEPS is enabled, installing AI services dependencies...${NC}"
        local current_dir=$(pwd)
        local project_root="$SCRIPT_DIR/../.."
        cd "$project_root"

        if ! make ai-install; then
            cd "$current_dir"
            handle_error "Failed to install AI services dependencies with 'make ai-install'"
        fi

        echo -e "${GREEN}✅ AI services dependencies installed successfully${NC}"
        cd "$current_dir"
    fi
}

# Generate AI Elasticsearch mapping if enabled
generate_ai_es_mapping_if_enabled() {
    if load_config && [ "$GENERATE_AI_ES_MAPPING" = "1" ]; then
        echo -e "${GREEN}🔍 GENERATE_AI_ES_MAPPING is enabled, generating AI Elasticsearch mapping...${NC}"
        local current_dir=$(pwd)
        local project_root="$SCRIPT_DIR/../.."
        cd "$project_root"

        if ! make ai-generate-es-mapping; then
            cd "$current_dir"
            handle_error "Failed to generate AI Elasticsearch mapping with 'make ai-generate-es-mapping'"
        fi

        echo -e "${GREEN}✅ AI Elasticsearch mapping generated successfully${NC}"
        cd "$current_dir"
    fi
}

# =============================================================================
# Bootstrap Functions
# =============================================================================

# Get admin email from service-ai-data/.env
get_admin_email() {
    local project_root="$SCRIPT_DIR/../.."
    local ai_data_env="$project_root/service-ai-data/.env"
    local admin_email=""

    if [ -f "$ai_data_env" ]; then
        # Use tail -n 1 to get only the last occurrence if there are duplicates
        admin_email=$(grep "^LOCAL_ADMIN_EMAIL=" "$ai_data_env" 2>/dev/null | tail -n 1 | cut -d'=' -f2- | tr -d '"' | tr -d ' ')
    fi

    if [ -z "$admin_email" ]; then
        echo -e "${RED}❌ Could not find LOCAL_ADMIN_EMAIL in $ai_data_env${NC}"
        return 1
    fi

    echo "$admin_email"
    return 0
}

# Wait for Elasticsearch to be ready
wait_for_elasticsearch() {
    if ! load_config || [ "$START_ES" != "1" ]; then
        return 0
    fi

    echo -e "${BLUE}⏳ Waiting for Elasticsearch to be ready...${NC}"

    local attempt=0
    local es_mappings_url="${ES_HOST}/_mappings"

    while [ $attempt -lt $ES_POLL_MAX_ATTEMPTS ]; do
        if curl --silent --fail --user "$ES_USER:$ES_PASS" "$es_mappings_url" --output /dev/null 2>/dev/null; then
            echo -e "${GREEN}✅ Elasticsearch is ready!${NC}"
            return 0
        fi

        attempt=$((attempt + 1))
        # Show progress every 3 attempts
        if [ $((attempt % 3)) -eq 0 ]; then
            echo -e "${YELLOW}  Still waiting for Elasticsearch... ($((attempt * POLL_INTERVAL))s)${NC}"
        fi
        sleep "$POLL_INTERVAL"
    done

    echo -e "${RED}❌ Elasticsearch did not become ready after $((ES_POLL_MAX_ATTEMPTS * POLL_INTERVAL)) seconds${NC}"
    echo -e "  💡 You can manually run the bootstrap later"
    return 1
}

# Wait for service-ai-data to be ready
wait_for_service_ready() {
    if ! poll_http_endpoint "$PRODUCT_SETUP_CONFIG_ENDPOINT" "$SERVICE_POLL_MAX_ATTEMPTS" "$POLL_INTERVAL" "service-ai-data"; then
        echo -e "  💡 You can manually run the bootstrap later"
        return 1
    fi

    return 0
}

# Check for pre-existing bootstrap errors
check_bootstrap_errors() {
    echo -e "${BLUE}🔍 Checking bootstrap status...${NC}"

    local status_response=$(curl --silent --fail "$PRODUCT_SETUP_STATUS_ENDPOINT" 2>/dev/null)

    if [ $? -eq 0 ] && [ -n "$status_response" ]; then
        local bootstrap_error=$(extract_json_field "$status_response" "bootstrap_error")

        # Check if bootstrap_error contains "Exception" or other error indicators
        if [ -n "$bootstrap_error" ] && echo "$bootstrap_error" | grep -qi "exception\|error"; then
            display_error_box "BOOTSTRAP ERROR DETECTED" "$bootstrap_error"
            echo -e "${YELLOW}⚠️  Cannot proceed with bootstrap configuration due to the error above${NC}"
            echo -e "  💡 Please fix the issue and try again"
            return 1
        else
            echo -e "${GREEN}✅ No bootstrap errors detected${NC}"
        fi
    else
        echo -e "${YELLOW}⚠️  Could not retrieve bootstrap status, proceeding anyway...${NC}"
    fi

    return 0
}

# Submit bootstrap configuration to service
submit_bootstrap_config() {
    local admin_email="$1"

    echo -e "${BLUE}🔧 Applying product setup configuration...${NC}"

    local response=$(curl --silent --request POST \
        --url "${AI_DATA_BASE_URL}/api/v1/product-setup/config/apply" \
        --header 'Content-Type: application/json' \
        --data @- <<EOF
{
  "config": {
    "host": "$ES_HOST",
    "hosts": ["$ES_HOST"],
    "basic_user": "$ES_USER",
    "basic_pass": "$ES_PASS",
    "ca_certs": "",
    "verify_certs": false,
    "request_timeout": 30.0
  },
  "admin_email": "$admin_email"
}
EOF
)

    # Check if curl succeeded and validate response
    if [ $? -ne 0 ]; then
        echo -e "${RED}❌ Failed to apply bootstrap configuration${NC}"
        echo -e "  💡 The service may not be ready yet. You can manually run the bootstrap later."
        return 1
    fi

    # Check if response contains error indicators
    if echo "$response" | grep -qi "error\|fail\|detail"; then
        echo -e "${RED}❌ Bootstrap configuration failed${NC}"
        echo -e "  📋 Response: $response"
        return 1
    fi

    echo -e "${GREEN}✅ Bootstrap configuration request submitted${NC}"
    echo -e "  📋 Response: $response"
    return 0
}

# Apply bootstrap configuration if enabled
apply_bootstrap_if_enabled() {
    if ! load_config || [ "$APPLY_BOOTSTRAP" != "1" ]; then
        return 0
    fi

    echo ""
    echo -e "${PURPLE}${BOLD}🚀 Applying bootstrap configuration${NC}"
    echo ""

    # Clean up any previous temporary bootstrap files
    rm -f /tmp/bootstrap.* 2>/dev/null

    local admin_email
    admin_email=$(get_admin_email) || return 1
    echo -e "${BLUE}📧 Using admin email: $admin_email${NC}"

    wait_for_elasticsearch || return 1
    wait_for_service_ready || return 1
    check_bootstrap_errors || return 1
    submit_bootstrap_config "$admin_email" || return 1

    echo -e "${GREEN}✅ Bootstrap configuration submitted${NC}"
    echo -e "  💡 Bootstrap process will continue in the background"
    echo -e "  💡 Check status with: curl http://localhost:8001/api/v1/product-setup/status"

    return 0
}

# Start LocalStack
start_localstack() {
    echo ""
    echo -e "${GREEN}✨ Starting LocalStack...${NC}"
    echo -e "${PURPLE}========================================${NC}"

    local current_dir=$(pwd)
    local resource_cx_dir="$SCRIPT_DIR/.."

    install_ai_services_deps_if_enabled
    generate_ai_es_mapping_if_enabled
    start_connection_manager_port_forward
    start_elasticsearch_if_enabled
    start_cx_services_if_enabled

    # Change to resource-cx directory for npm command
    cd "$resource_cx_dir"
    echo -e "${GREEN}🚀 Starting LocalStack services in background...${NC}"

    # Start LocalStack in background
    npm run start:localstack &
    local localstack_pid=$!

    cd "$current_dir"

    # Apply bootstrap configuration if enabled (while services are starting)
    apply_bootstrap_if_enabled

    # Wait for the background process (this keeps the script running)
    echo -e "${PURPLE}========================================${NC}"
    echo -e "${GREEN}🎉 LocalStack services are running (PID: $localstack_pid)${NC}"
    echo -e "${YELLOW}💡 Press Ctrl+C to stop all services${NC}"
    wait $localstack_pid
}

# =============================================================================
# Main Script Execution
# =============================================================================

main() {
    local scenario_name=""
    local skip_cleanup=false
    
    # Parse command-line arguments
    while [[ $# -gt 0 ]]; do
        case $1 in
            --scenario|-s)
                scenario_name="$2"
                shift 2
                ;;
            --skip-cleanup)
                skip_cleanup=true
                shift
                ;;
            --help|-h)
                echo "Usage: $0 [OPTIONS] [SCENARIO_NAME]"
                echo ""
                echo "Options:"
                echo "  --scenario, -s SCENARIO_NAME    Apply specific scenario"
                echo "  --skip-cleanup                  Skip pre-start cleanup (keep existing data)"
                echo "  --help, -h                      Show this help message"
                echo ""
                echo "Positional Arguments:"
                echo "  SCENARIO_NAME                   Scenario to apply (without --scenario flag)"
                echo "                                  Examples: 'onprem-onboarding-freshinstall'"
                echo "                                            'onprem-onboarding-post-bootstrap'"
                echo "                                            'default' (reset to .env.template)"
                echo ""
                echo "Examples:"
                echo "  $0                                              # Interactive scenario selection"
                echo "  $0 --scenario onprem-onboarding-freshinstall   # Apply specific scenario"
                echo "  $0 -s onprem-onboarding-post-bootstrap         # Apply scenario (short form)"
                echo "  $0 onprem-onboarding-freshinstall              # Apply scenario (positional)"
                echo "  $0 onprem-onboarding-freshinstall --skip-cleanup  # Skip pre-start cleanup"
                echo "  $0 default                                      # Reset to default template"
                exit 0
                ;;
            -*)
                echo -e "${RED}❌ Unknown option: $1${NC}"
                echo "Use --help for usage information"
                exit 1
                ;;
            *)
                # Treat as positional scenario name
                scenario_name="$1"
                shift
                ;;
        esac
    done

    # Scenario selection (optional)
    echo ""
    echo -e "${PURPLE}${BOLD}🚀 LocalStack Startup${NC}"
    echo ""

    # Offer scenario selection if templates exist
    if ls "$SCRIPT_DIR"/.env.template.* 1> /dev/null 2>&1; then
        select_scenario "$scenario_name" || exit 1
    fi

    # Run cleanup before starting (unless skipped)
    if [ "$skip_cleanup" = false ]; then
        echo ""
        echo -e "${YELLOW}🧹 Running pre-start cleanup...${NC}"
        if [ -x "$SCRIPT_DIR/cleanup.sh" ]; then
            "$SCRIPT_DIR/cleanup.sh" --pre-start || {
                echo -e "${RED}❌ Cleanup failed${NC}"
                exit 1
            }
        else
            echo -e "${YELLOW}⚠️  cleanup.sh not found or not executable, skipping cleanup${NC}"
        fi
    else
        echo ""
        echo -e "${YELLOW}⏭️  Skipping pre-start cleanup${NC}"
    fi

    # Check prerequisites first
    if ! check_prerequisites; then
        echo ""
        echo -e "${YELLOW}👋 Exiting due to unmet prerequisites${NC}"
        exit 1
    fi

    setup_env_file
    display_env_config
    prompt_user_confirmation

    # Setup seed resources from .env configuration
    setup_seed_resources

    # Setup LocalStack environment configurations (after user confirms)
    setup_localstack_env

    start_localstack
}

# Run main function with all arguments
main "$@"
