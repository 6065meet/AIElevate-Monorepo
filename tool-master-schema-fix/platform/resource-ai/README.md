# Resource-AI: Development Tools & Infrastructure Utilities

This directory contains unified development tools and infrastructure configurations for all AI/ML microservices (`service-ai-*`) in the MaaS platform monorepo.

## Directory Structure

```
resource-ai/
├── scripts/              # Shared scripts for development and CI/CD
│   ├── makefile.common   # Centralized Makefile targets for all services
│   ├── port-forward.sh   # Smart kubectl port-forward for any service/external service
│   ├── setup-service-dependencies.py  # Auto-discover and setup port-forwards for service dependencies
│   ├── install.sh        # Dependency installation scripts
│   ├── generate_*.sh     # Schema and model generation utilities
│   └── README.md         # Scripts-specific documentation
└── README.md             # This file
```

---

## Makefile Architecture

### Overview

The Makefile system uses a **shared include pattern** to eliminate duplication across all 9 service-ai-* directories. Each service has a minimal 4-line Makefile that includes the shared `makefile.common` file.

### Standard Targets

All services expose these targets:

#### Development
- `make start` — Start the service locally with hot reload (watches for file changes)
- `make debug` — Start with debugger attached (VS Code attach to localhost:5678)
- `make debug-break` — Start with debugger waiting for client connection
- `make test` — Run pytest suite with verbose output and warning suppression
- `make lint` — Run black (formatting) → ruff (linting) with auto-fix

#### Maintenance
- `make install` — Install dependencies via Poetry
- `make clean` — Remove Python cache, .pytest_cache, .ruff_cache, .venv artifacts

#### Local Services (Docker)
- `make docker-redis` — Start local Redis Docker container on port 6379
  - Provides isolated Redis instance for local development (doesn't pollute shared K8s Redis)
  - Requires Docker to be installed
  - Automatically uses correct port (6379) matching service configs
  - Example: `make docker-redis && make test`
- `make stop-redis` — Stop and remove local Redis Docker container

#### Kubernetes Port-Forwarding
- `make pf [SERVICE]` — Start kubectl port-forward to service pod
  - Without SERVICE parameter: forwards current service
  - With SERVICE parameter: forwards any service-ai-* (e.g., `make pf service-ai-data`)
  - Examples:
    ```bash
    make pf                  # Forward current service to its standard port
    make pf service-ai-llm   # Forward LLM service to port 8006
    ```
- `make pf-all-deps` — Auto-discover and forward all service dependencies
  - Parses `app/core/config.py` for `_URL` environment variables
  - Automatically identifies which services are dependencies
  - Starts port-forwards for entire dependency chain
  - **Note:** Does NOT include Redis (use `make docker-redis` for local Redis)
  - Example in service-ai-workflow:
    ```bash
    make pf-all-deps
    # → Automatically forwards: data:8001, mcp-server:8007, llm:8006, claim:8002
    ```
- `make kill-pf` — Stop all kubectl port-forward processes

#### Service-Specific Targets
Some services have custom targets. Check `make help` in each directory:
- `service-ai-data`: `make generate-mappings` — Generate Elasticsearch index mappings

### Variables (Overridable)

```bash
# Kubernetes configuration
make start K8S_NAMESPACE=staging      # Use staging namespace instead of 'ai'

# Port configuration (rarely needed - service ports are standardized)
make debug DEBUG_PORT=5679            # Use alternate debug port
```

### Standard Port Assignments (Local Development)

For consistent local development, services use standardized ports **8000-8009**:

| Service | Port | Usage |
|---------|------|-------|
| `service-ai-gateway` | 8000 | API Gateway |
| `service-ai-data` | 8001 | Data Service |
| `service-ai-claim` | 8002 | Claims Management |
| `service-ai-connection-manager` | 8003 | Connection Config |
| `service-ai-dify-manager` | 8004 | Dify Integration |
| `service-ai-executor` | 8005 | Task Execution |
| `service-ai-llm` | 8006 | LLM/AI Models |
| `service-ai-mcp-server` | 8007 | MCP Server |
| `service-ai-mcp-tools-manager` | 8008 | MCP Tools |
| `service-ai-workflow` | 8009 | Workflow Orchestration |

**Extended Local Services**:
| Service | Port | Usage |
|---------|------|-------|
| `service-ai-feature-flag` | 8011 | Feature Flag API |

**Local Services** (Docker):
| Service | Port | Usage |
|---------|------|-------|
| `redis` | 6379 | Cache/Message Queue (local Docker) |

**External Services** (no port-forward needed):
| Service | URL |
|---------|-----|
| `VLLM_API_URL` | `https://qwen3-32b-aworld-fxajp.eastus2.inference.ml.azure.com/v1` (Azure) |

---

## How to Use the Makefile in Development

### Starting a Single Service

```bash
cd service-ai-data
make install    # Install dependencies once
make start      # Start with hot reload
# Service now running at http://localhost:8001
```

### Debugging a Service with VS Code

```bash
cd service-ai-workflow
make debug-break  # Start debugger waiting for client
# Then in VS Code: Run → Start Debugging (will attach to localhost:5678)
# Breakpoints now work; execution pauses when hit
```

### Testing Code with Dependency Services

```bash
cd service-ai-claim
make docker-redis      # Start local Redis (one-time, or run in background)
make pf-all-deps       # Auto-forwards: data:8001, connections:8003
make test              # Run tests with dependencies available
```

### Running Tests with Coverage

Coverage is automatically collected for select services (data, workflow). View with:

```bash
cd service-ai-data
make test  # Output includes coverage report
```

### Cleaning Build Artifacts

```bash
cd service-ai-executor
make clean  # Removes .venv, .pytest_cache, .ruff_cache, __pycache__
```

---

## Maintaining the Makefile System

### Adding a New Service

1. Create `service-ai-newservice/Makefile`:
   ```makefile
   # service-ai-newservice/Makefile
   SERVICE_NAME := service-ai-newservice
   SERVICE_PORT := 8012  # IMPORTANT: Assign unused port from 8000-8999
   
   .PHONY: help
   help: help-common
   
   include $(shell cd $(dir $(lastword $(MAKEFILE_LIST))).. && pwd)/resource-ai/scripts/makefile.common
   ```

2. Update `/resource-ai/scripts/setup-service-dependencies.py`:
   - Add to `VAR_TO_SERVICE_PORT` dictionary:
     ```python
     "NEWSERVICE_URL": ("service-ai-newservice", 8012),
     ```

3. Update service's `app/core/config.py`:
   - Reference other services using standardized ports:
     ```python
     DATA_SERVICE_URL: str = "http://localhost:8001"
     ```

4. Update service's `pyproject.toml` pytest config:
   - Ensure pytest flags are consistent:
     ```toml
     addopts = "--verbose -q --disable-warnings"
     ```

5. Test the setup:
   ```bash
   cd service-ai-newservice
   make help          # Verify all targets show
   make install       # Install dependencies
   make start         # Start service
   ```

### Adding a New Service Dependency Mapping

When a service newly depends on another service:

1. Add environment variable reference to `app/core/config.py`:
   ```python
   NEW_DEPENDENCY_URL: str = "http://localhost:8001"
   ```

2. Update `/resource-ai/scripts/setup-service-dependencies.py`:
   ```python
   VAR_TO_SERVICE_PORT = {
       ...
       "NEW_DEPENDENCY_URL": ("service-ai-target", 8001),
       ...
   }
   ```

3. Test:
   ```bash
   cd your-service
   make pf-all-deps  # Should now include the new dependency
   ```

### Updating Shared Makefile Targets

The shared targets live in `resource-ai/scripts/makefile.common`. Any changes there apply to **all services immediately**.

**Key targets to understand:**
- `help-common` — Displays all available targets
- `start` — Uses Poetry to run the FastAPI app with uvicorn hot reload
- `lint` — Runs `black app tests` then `ruff check . --fix`
- `test` — Runs `poetry run pytest` with configured flags
- `pf` — Delegates to `port-forward.sh` with service parameter
- `pf-all-deps` — Calls Python script for dependency discovery
- `kill-pf` — Uses `pkill` to terminate all kubectl port-forwards

### Port Assignment Strategy

Ports 8000-8009 are reserved for service-ai-* services. When adding a new service:

1. Check [Standard Port Assignments](#standard-port-assignments-local-development) table
2. Assign the next available port
3. Update both Makefile and `setup-service-dependencies.py`
4. Update all services that depend on the new service's `config.py`

### External Service Configuration

Services that connect to external services (Azure VLLM, external Redis, etc.) should:

1. Define URL in `app/core/config.py` with sensible default:
   ```python
   VLLM_API_URL: str = "https://qwen3-32b-aworld-fxajp.eastus2.inference.ml.azure.com/v1"
   ```

2. Document in the service's README why external URLs are excluded from `setup-service-dependencies.py`

---

## Scripts Reference

### makefile.common
Central Makefile included by all service-ai-* services. Contains shared targets.

**Location:** `resource-ai/scripts/makefile.common`
**Dependencies:** Poetry, ruff, black, pytest
**Used by:** All 9 service-ai-* Makefiles

### port-forward.sh
Smart kubectl port-forward wrapper supporting service-ai-* and external services (redis).

**Usage:**
```bash
./port-forward.sh <SERVICE_NAME> <LOCAL_PORT> [NAMESPACE]
```

**Examples:**
```bash
./port-forward.sh service-ai-data 8001 ai        # Forward service-ai-data to 8001
./port-forward.sh redis 6379 ai                   # Forward Redis to 6379
```

**Features:**
- Auto-discovers pods via kubectl label selectors
- Validates service names
- Tests connectivity with netcat
- Manages PID files for tracking
- Graceful error messages

### setup-service-dependencies.py
Python script to auto-discover service dependencies and set up port-forwards.

**Usage:**
```bash
python3 setup-service-dependencies.py <SERVICE_NAME> [NAMESPACE]
```

**Examples:**
```bash
python3 setup-service-dependencies.py service-ai-workflow ai
# Output:
#  🔍 Analyzing dependencies for service-ai-workflow...
#  📦 Found 4 service dependencies:
#    - DATA_SERVICE_URL → service-ai-data:8001
#    - MCP_SERVER_URL → service-ai-mcp-server:8007
#    - LLM_SERVICE_URL → service-ai-llm:8006
#    - CLAIM_SERVICE_URL → service-ai-claim:8002
#  
#  🔗 Starting port-forwards for 4 service(s)...
#  ✅ Setup complete: 4/4 port-forwards established
```

**Behavior:**
1. Reads service's `app/core/config.py`
2. Extracts all `_URL` environment variables
3. Maps to service names via `VAR_TO_SERVICE_PORT` dictionary
4. Calls `port-forward.sh` for each dependency
5. Reports success/failure count

---

## Troubleshooting

### Port Forward Not Working

**Issue:** `make pf` fails with "Pod not found"

**Debug steps:**
```bash
# 1. Check kubectl context
kubectl config current-context

# 2. Verify pod exists
kubectl get pods -n ai -l app=service-ai-data

# 3. Check if port is already in use
lsof -i :8001

# 4. Kill existing port-forwards and retry
make kill-pf
make pf
```

### Tests Failing with Import Errors

**Issue:** `ImportError: No module named 'library_ai_*'`

**Solution:**
```bash
# Reinstall with Poetry's path dependencies
cd service-ai-workflow
make clean
make install
make test
```

### Makefile Include Path Issues

**Issue:** `Error: makefile.common not found`

**Debug:**
```bash
# The path calculation is: ../resource-ai/scripts/makefile.common
# Verify structure:
ls -la ../resource-ai/scripts/makefile.common

# If missing, you may have run make from wrong directory
cd service-ai-data  # Make sure you're in correct service directory
make help
```

---

## Contributing

### Adding a Shared Makefile Feature

1. Add target to `resource-ai/scripts/makefile.common`
2. Test across multiple services:
   ```bash
   cd service-ai-data && make <newtarget>
   cd service-ai-workflow && make <newtarget>
   ```
3. Update this README with documentation
4. Update `help-common` target if user-facing

### Updating Python Dependencies

Poetry is used for Python dependency management:

```bash
cd service-ai-data

# Add new dependency
poetry add httpx

# Update existing
poetry update pydantic

# Sync local environment
make install
```

New poetry.lock changes should be committed to git.

---

## References

- **Service Conventions:** See [MaaS Platform Monorepo structure docs]()
- **Python Service Template:** Review `service-ai-data` as reference implementation
- **Kubernetes Setup:** Verify kubectl context with `kubectl config current-context`

---

## FAQ

**Q: Do I need to run `make install` every time I pull?**
A: Only if dependencies changed. Poetry re-uses cached packages. Run it monthly or after `poetry.lock` changes.

**Q: Why are ports 8010+ reserved?**
A: Because 9000+ are used by integration tests and 8000-8009 are the standard service range.

**Q: Can I change the standard port for a service?**
A: Yes, but update `makefile.common`, `setup-service-dependencies.py`, all `config.py` files that reference it, and this README. Coordinate with team to avoid conflicts.

**Q: How do I port-forward Redis from my local machine?**
A: `make pf redis` in any service-ai-* directory. Redis will be available at `redis://localhost:6379`.

**Q: What if a service doesn't need a Makefile modification?**
A: All services need one with `SERVICE_NAME` and `SERVICE_PORT` defined so they can include `makefile.common`.

---

**Last Updated:** March 2026  
**Maintained by:** AI Platform Team
