# Default target
PRESET ?= default
ENV ?= dev

help:
	@echo "Available commands:"
	@printf "  %-30s - %s\n" "make install" "Install dependencies for both CX and AI services"
	@printf "  %-30s - %s\n" "make stack-start" "Start LocalStack (default PRESET=default ENV=dev; optional PRESET/ENV)"
	@printf "  %-30s - %s\n" "make stack-status" "Check LocalStack status"
	@printf "  %-30s - %s\n" "make stack-logs [SERVICE=...]" "Tail LocalStack logs (all or one service)"
	@printf "  %-30s - %s\n" "make stack-stop" "Stop LocalStack"
	@printf "  %-30s - %s\n" "make cx-install" "Install dependencies for CX services"
	@printf "  %-30s - %s\n" "make cx-start-dev" "Start CX LocalStack (default ENV=dev)"
	@printf "  %-30s - %s\n" "make cx-check-code" "Run CX service code checks"
	@printf "  %-30s - %s\n" "make cx-build-resources" "Build CX common resources"
	@printf "  %-30s - %s\n" "make cx-generate-column-ids" "Generate column ID constants from metadata"
	@printf "  %-30s - %s\n" "make cx-test" "Run tests for main CX services and libraries"
	@printf "  %-30s - %s\n" "make cx-audit" "Run audit for main CX services and libraries"
	@printf "  %-30s - %s\n" "make cx-debug-pod SERVICE=<service>" "Enable Node.js debugger and port-forward"
	@printf "  %-30s - %s\n" "make cx-sync-selectors" "Sync selectors for CX resources"
	@printf "  %-30s - %s\n" "make ai-install" "Install Python dependencies for AI services"
	@printf "  %-30s - %s\n" "make ai-generate-es-mapping" "Generate or update ES mappings"

###
# Common
###

# Install all dependencies for both CX and AI services
install: cx-install ai-install

# Start localstack (optional PRESET and ENV)
stack-start:
	npm run stack:build:start --prefix resource-cx/localstack -- --preset $(PRESET) --env $(ENV)

# Check LocalStack status
stack-status:
	npm run stack:status --prefix resource-cx/localstack

# Tail LocalStack logs
stack-logs:
	npm run stack:logs --prefix resource-cx/localstack $(if $(SERVICE),-- $(SERVICE),)

# Stop localstack
stack-stop:
	npm run stack:stop --prefix resource-cx/localstack

###
# CX Services Management
###

# Install dependencies for CX services
cx-install:
	./resource-cx/scripts/install.sh

# Start LocalStack with CX services (default ENV=dev, optional PRESET)
cx-start-dev:
	npm run stack:build:start --prefix resource-cx/localstack -- --preset cx --env $(ENV)

# Run code checks for CX services and libraries
cx-check-code:
	npm run check:code --prefix resource-cx

# Build common resources for CX services
cx-build-resources:
	npm run build:resources --prefix resource-cx

# Generate column ID constants from metadata for CX services
cx-generate-column-ids:
	npm run generate:column-ids --prefix library-nodejs-common/library-common-resources

# Run tests for main CX services and libraries
cx-test:
	npm run test --prefix resource-cx

# Run audit for main CX services and libraries
cx-audit:
	./resource-cx/scripts/audit.sh

# Enable Node.js debugger and port-forward for a specific CX service (SERVICE=...)
cx-debug-pod:
	@./resource-cx/scripts/enable-pod-debugger.sh $(SERVICE)

# Sync selectors for CX resources
cx-sync-selectors:
	npm run sync:selectors --prefix resource-cx

###
# AI Services Management
###

# Install dependencies for AI services
ai-install:
	./resource-ai/scripts/install.sh

# Generate or update ES mappings for AI services
ai-generate-es-mapping:
	./resource-ai/scripts/generate_es_mappings.sh

