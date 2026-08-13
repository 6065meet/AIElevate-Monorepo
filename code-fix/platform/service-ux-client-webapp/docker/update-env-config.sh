#!/bin/sh

# Simple script to update env.config.json with environment variables
# Usage: ./update-env-config.sh [-f CONFIG_FILE_PATH] [VAR1] [VAR2] [VAR3] ...

# Default config file path
CONFIG_FILE="/usr/share/nginx/html/env.config.json"

# Parse command line arguments
while getopts "f:" opt; do
    case $opt in
        f)
            CONFIG_FILE="$OPTARG"
            ;;
        \?)
            echo "Invalid option: -$OPTARG" >&2
            echo "Usage: $0 [-f CONFIG_FILE_PATH] [VAR1] [VAR2] [VAR3] ..." >&2
            exit 1
            ;;
    esac
done

# Shift the processed options out of the argument list
shift $((OPTIND-1))

# Function to check if a variable exists and is not empty
check_var() {
    local var_name="$1"
    local var_value=$(eval echo "\$$var_name")
    if [ -n "$var_value" ]; then
        return 0
    else
        return 1
    fi
}

# Function to escape JSON strings (basic escaping)
escape_json() {
    echo "$1" | sed 's/\\/\\\\/g' | sed 's/"/\\"/g'
}

# Start with opening brace
echo "{" > "$CONFIG_FILE"

# If no arguments provided, use a default set of common environment variables
if [ $# -eq 0 ]; then
    # Default environment variables to check
    ENV_VARS="LAUNCHDARKLY_CLIENT_SIDE_ID AILEVATE_CUSTOMER_NAME AILEVATE_CUSTOMER_ENVIRONMENT AILEVATE_CUSTOMER_BUILD_ID"
else
    ENV_VARS="$@"
fi

# Count how many variables we'll actually write
var_count=0
for var_name in $ENV_VARS; do
    if check_var "$var_name"; then
        var_count=$((var_count + 1))
    fi
done

current_var=0

# Process each environment variable
for var_name in $ENV_VARS; do
    if check_var "$var_name"; then
        var_value=$(eval echo "\$$var_name")
        escaped_value=$(escape_json "$var_value")
        
        current_var=$((current_var + 1))
        
        # Add the variable to the JSON
        
        # Add comma if not the last variable
        if [ $current_var -lt $var_count ]; then
            echo "  \"$var_name\": \"$escaped_value\"," >> "$CONFIG_FILE"
        else
            echo "  \"$var_name\": \"$escaped_value\"" >> "$CONFIG_FILE"
        fi
    fi
done

# Close the JSON object
echo "}" >> "$CONFIG_FILE"

echo "Successfully updated $CONFIG_FILE"
echo "Current configuration:"
cat "$CONFIG_FILE" 