# LocalStack Development Environment

Complete local development environment for AI services with optional Elasticsearch and CX services.

## Quick Start

```bash
# Start with a scenario (interactive menu)
make cx-start-localstack

# Or specify scenario directly
make cx-start-localstack scenario=onprem-onboarding-freshinstall

# Skip cleanup to preserve data between runs
make cx-start-localstack scenario=onprem-onboarding-post-bootstrap skip-cleanup=1
```

This will:
1. Run pre-start cleanup (stops ES, cleans bootstrap files, etc.)
2. Load the specified scenario configuration
3. Start LocalStack services

---

## Available Commands

| Command | Description |
|---------|-------------|
| `make cx-start-localstack` | Start with scenario (runs pre-start cleanup) |
| `make cx-teardown-localstack` | Manual cleanup after stopping |
| `make cx-revert-localstack` | Restore original `.env` files |
| `make es-start` | Start Elasticsearch (keeps data) |
| `make es-stop` | Stop Elasticsearch (keeps data) |
| `make es-destroy` | Stop ES + remove all data |

---

## Scenarios

Scenarios are predefined configurations for common workflows. Each scenario is a `.env.template.{name}` file.

### Available Scenarios

| Scenario | Description | Bootstrap | Use Case |
|----------|-------------|-----------|----------|
| `onprem-onboarding-freshinstall` | Fresh install state | ❌ Not applied | Test initial setup, pre-bootstrap flows |
| `onprem-onboarding-post-bootstrap` | Post-bootstrap ready | ✅ Applied | Test magic link, onboarding next steps |

### Using Scenarios

```bash
# Method 1: Make command (recommended)
make cx-start-localstack scenario=onprem-onboarding-freshinstall

# Method 2: Script with scenario name
./resource-cx/localstack/start.sh onprem-onboarding-post-bootstrap

# Method 3: Interactive menu
make cx-start-localstack
```

### Creating Custom Scenarios

1. Copy an existing template:
   ```bash
   cp resource-cx/localstack/.env.template.onprem-onboarding-freshinstall \
      resource-cx/localstack/.env.template.my-scenario
   ```

2. Edit configuration and add description at the top

3. Use it: `make cx-start-localstack scenario=my-scenario`

**Template Structure:**
```bash
# =============================================================================
# LocalStack Configuration - {Scenario Name}
# =============================================================================
# Description: {what this scenario does}
# Use case: {when to use this}

START_ES=1
APPLY_BOOTSTRAP=1
CLEANUP_DESTROY_ES=0  # Set to 1 for fresh data each run
# ... other settings
```

---

## Configuration

### Key Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `START_ES` | `1` | Start Elasticsearch & Kibana |
| `START_CX_SERVICES` | `0` | Start CX stack (UI, middleware, reporting) |
| `APPLY_BOOTSTRAP` | `1` | Apply bootstrap seed files |
| `BOOTSTRAP_SEED_DATA` | `default` | Seed data directory to use |

### Pre-Start Cleanup Options

Cleanup runs **automatically before starting** to ensure a clean state:

| Variable | Default | Description |
|----------|---------|-------------|
| `CLEANUP_STOP_LOCALSTACK` | `1` | Stop AI services from previous run |
| `CLEANUP_STOP_ES` | `1` | Stop Elasticsearch containers |
| `CLEANUP_DESTROY_ES` | `1` | ⚠️ **DESTRUCTIVE**: Delete all ES data |
| `CLEANUP_CLEAN_BOOTSTRAP` | `1` | Remove `/tmp/bootstrap*` files |
| `CLEANUP_STOP_PORT_FORWARD` | `1` | Stop kubectl port-forward |
| `CLEANUP_CLEAN_COMPILED_RESOURCES` | `1` | Remove compiled-resources directory |

💡 **Skip cleanup to preserve data:**
```bash
make cx-start-localstack scenario=my-scenario skip-cleanup=1
```

⚠️ **Data preservation:** Set `CLEANUP_DESTROY_ES=0` in your scenario to keep ES data between runs.

---

## Environment Files

LocalStack manages three types of `.env` files per service:

- **`.env`** - Active configuration (auto-managed, backed up on first run)
- **`.env.localstack`** - Default LocalStack settings (versioned)
- **`.env.localstack.override`** - Personal customizations (not versioned)

**For personal settings**, create `.env.localstack.override`:

```bash
# service-ai-data/.env.localstack.override
LOCAL_ADMIN_EMAIL=your.email@ailevate.com
DEBUG_MODE=true
```

---

## Seed Data

Bootstrap combines:
- **Base data** from `service-ai-data/app/resources/`
- **Scenario overlays** from `partial-resources/{BOOTSTRAP_SEED_DATA}/`
- **Compiled output** to `compiled-resources/` for LocalStack

Custom seed data:
```bash
mkdir -p resource-cx/localstack/partial-resources/my-scenario/seed_data
# Add your JSON files
# Set BOOTSTRAP_SEED_DATA=my-scenario in your scenario template
```

---

## Service Ports

| Service | Port |
|---------|------|
| AI Gateway | `8000` |
| AI Data | `8001` |
| Connection Manager | `8003` |
| Elasticsearch | `9200` |
| Kibana | `5601` |

---

## Common Workflows

### Testing Fresh Install → Post-Bootstrap

```bash
# 1. Start with fresh install
make cx-start-localstack scenario=onprem-onboarding-freshinstall

# 2. Test pre-bootstrap functionality
# ... your tests ...

# 3. Continue to post-bootstrap
make cx-teardown-localstack
make cx-start-localstack scenario=onprem-onboarding-post-bootstrap

# 4. Test post-bootstrap features
# ... your tests ...
```

### Rapid Development with Data Persistence

```bash
# Create custom scenario with persistent data
cat > resource-cx/localstack/.env.template.dev-persist <<EOF
# Development with persistent data
START_ES=1
APPLY_BOOTSTRAP=1
CLEANUP_DESTROY_ES=0  # Keep data between sessions
CLEANUP_STOP_ES=0     # Keep ES running
CLEANUP_CLEAN_BOOTSTRAP=0
EOF

# Use it
make cx-start-localstack scenario=dev-persist
```

---

## Troubleshooting

| Issue | Solution |
|-------|----------|
| Port conflicts | `make es-destroy` |
| Wrong configuration | `make cx-revert-localstack` |
| Stale ES data | `make es-destroy && make cx-start-localstack` |
| Scenario not found | Check filename: `.env.template.{scenario-name}` |
| Services fail to start | Verify kubectl context: `kubectl config current-context` |

**Debug active configuration:**
```bash
cat resource-cx/localstack/.env
grep CLEANUP_ resource-cx/localstack/.env
```

---

## Advanced Usage

### Programmatic Scenario Selection (CI/CD)

```bash
# GitHub Actions example
- name: Setup LocalStack
  run: make cx-start-localstack scenario=ci-testing

- name: Cleanup
  run: |
    # Override for full cleanup in CI
    sed -i 's/CLEANUP_DESTROY_ES=0/CLEANUP_DESTROY_ES=1/' resource-cx/localstack/.env
    make cx-teardown-localstack
```

### List Available Scenarios

```bash
ls -1 resource-cx/localstack/.env.template.* | sed 's/.*\.env\.template\.//'
```

### Compare Scenarios

```bash
diff resource-cx/localstack/.env.template.scenario1 \
     resource-cx/localstack/.env.template.scenario2
```

---

## Checklist

- [ ] Set `LOCAL_ADMIN_EMAIL` in `service-ai-data/.env.localstack.override`
- [ ] Choose appropriate scenario for your workflow
- [ ] Run `make cx-start-localstack`
- [ ] Use `make cx-revert-localstack` when done
