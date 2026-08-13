# Environment Configuration Script

This directory contains a script to dynamically update the `env.config.json` file in your Docker container with environment variables.

## Script Available

**`update-env-config.sh`** - Simple script without external dependencies

## Usage

### Copy the script to your container

```bash
# Copy the script to your running container
docker cp docker/update-env-config.sh <container_name>:/tmp/

# Or copy it during build by adding to your Dockerfile:
COPY service-ux-client-webapp/docker/update-env-config.sh /tmp/update-env-config.sh
```

### Make it executable and run

```bash
# Inside the container
chmod +x /tmp/update-env-config.sh

# Run with default environment variables
/tmp/update-env-config.sh

# Run with custom environment variables
/tmp/update-env-config.sh CUSTOM_VAR1 CUSTOM_VAR2

# Use custom config file path
/tmp/update-env-config.sh -f /custom/path/config.json CUSTOM_VAR1

# Use custom path with no environment variables (uses defaults)
/tmp/update-env-config.sh -f /tmp/my-config.json
```

## Command Line Options

- **`-f CONFIG_FILE_PATH`** - Specify a custom path for the config file (optional)
  - Default: `/usr/share/nginx/html/env.config.json`

## Default Environment Variables

If no arguments are provided, the script will check for these default variables:
- `LAUNCHDARKLY_CLIENT_SIDE_ID`

## Output

The script will:
1. Check for the specified environment variables
2. Create a new `env.config.json` file with only the variables that exist and have values
3. Display the updated configuration
4. Place the file at the specified path (default: `/usr/share/nginx/html/env.config.json`)

## Example Output

```json
{
  "LAUNCHDARKLY_CLIENT_SIDE_ID": "<key>"
}
```

## Notes

- The script only includes environment variables that exist and are not empty
- JSON strings are properly escaped to prevent syntax errors
- The script directly overwrites the existing `env.config.json` file
- The configuration file is placed in the nginx public directory for web access by default
- No external dependencies required - works with minimal Alpine containers
- Uses standard Unix command-line conventions with the `-f` flag for file paths
- Properly handles JSON formatting without trailing commas 