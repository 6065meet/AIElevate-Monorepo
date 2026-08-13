# Default target
CUSTOMER ?= ailevate
DEPLOY_ENV ?= staging
FIX ?=
FORCE ?=
LOCALSTACK_ARGS = $(if $(PRESET),--preset $(PRESET),) $(if $(ENV),--env $(ENV),) $(if $(CUSTOMER),--customer $(CUSTOMER),)
LOCALSTACK_RETAIN_ELASTIC_STATE_ARG = $(if $(filter 1 true yes,$(RETAIN_ELASTIC_STATE)),--retain-elastic-state,)

# Keep local setup passwords out of make command-line variables and shell history.
unexport NEXTGEN_SQL_PASSWORD
unexport NEXTGEN_SMB_PASSWORD

help:
	@echo "Available commands:"
	@printf "  %-60s - %s\n" "make install" "Install dependencies for both CX and AI services"
	@printf "  %-60s - %s\n" "make stack-start PRESET=... ENV=..." "Start LocalStack (omitting PRESET/ENV displays preset guidance)"
	@printf "  %-60s - %s\n" "make stack-start-only SERVICES=..." "Start only selected LocalStack PM2 app names from the generated config"
	@printf "  %-60s - %s\n" "make stack-status" "Check LocalStack status"
	@printf "  %-60s - %s\n" "make stack-status-only SERVICES=..." "Check LocalStack status for only selected PM2 app names"
	@printf "  %-60s - %s\n" "make stack-logs [SERVICE=...]" "Tail LocalStack logs (all or one service)"
	@printf "  %-60s - %s\n" "make stack-restart-one SERVICE=..." "Restart a specific LocalStack service"
	@printf "  %-60s - %s\n" "make stack-stop [RETAIN_ELASTIC_STATE=1]" "Stop LocalStack; default removes local ElasticSearch state"
	@printf "  %-60s - %s\n" "make stack-stop-only SERVICES=..." "Stop only selected LocalStack PM2 app names; always retains local ElasticSearch state"
	@printf "  %-60s - %s\n" "make cx-install" "Install dependencies for CX services"
	@printf "  %-60s - %s\n" "make cx-bootstrap-local" "Apply local CX product setup config"
	@printf "  %-60s - %s\n" "make cx-create-internal-user-local EMAIL=..." "Create a local internal admin user"
	@printf "  %-60s - %s\n" "make cx-create-first-org-local EMAIL=... [ORG_NAME=...]" "Create a local first org with NextGen connections"
	@printf "  %-60s - %s\n" "make cx-start-dev ENV=..." "Start CX LocalStack with preset cx"
	@printf "  %-60s - %s\n" "make cx-check-code" "Run CX service code checks"
	@printf "  %-60s - %s\n" "make cx-build-resources" "Build CX common resources"
	@printf "  %-60s - %s\n" "make cx-generate-column-ids" "Generate column ID constants from metadata"
	@printf "  %-60s - %s\n" "make cx-test" "Run tests for main CX services and libraries"
	@printf "  %-60s - %s\n" "make cx-audit [FIX=true] [FORCE=true]" "Run audit for main CX services and libraries"
	@printf "  %-60s - %s\n" "make cx-debug-pod SERVICE=<service>" "Enable Node.js debugger and port-forward"
	@printf "  %-60s - %s\n" "make cx-check-pr-deploy PR=<id> SERVICE=<name> [DEPLOY_ENV=staging]" "Check if a PR is included in deployed service git-sha"
	@printf "  %-60s - %s\n" "make cx-sync-selectors" "Sync selectors for CX resources"
	@printf "  %-60s - %s\n" "make ai-install" "Install Python dependencies for AI services"
	@printf "  %-60s - %s\n" "make ai-generate-es-mapping" "Generate or update ES mappings"
	@printf "  %-60s - %s\n" "make ai-generate-pydantic-models" "Generate or update shared Pydantic models"

###
# Common
###

# Install all dependencies for both CX and AI services
install: cx-install ai-install

# Start localstack (requires PRESET and ENV; omitting them displays guidance)
stack-start:
	npm run stack:build:start --prefix resource-cx/localstack -- $(LOCALSTACK_ARGS) $(LOCALSTACK_RETAIN_ELASTIC_STATE_ARG)

stack-start-only:
	@test -n "$(SERVICES)" || (echo "SERVICES is required, e.g. make stack-start-only SERVICES=ai-data,localakv" && exit 1)
	npm run stack:build:start:only --prefix resource-cx/localstack -- $(LOCALSTACK_ARGS) --only $(SERVICES) $(LOCALSTACK_RETAIN_ELASTIC_STATE_ARG)

# Check LocalStack status
stack-status:
	npm run stack:status --prefix resource-cx/localstack

stack-status-only:
	@test -n "$(SERVICES)" || (echo "SERVICES is required, e.g. make stack-status-only SERVICES=ai-data,localakv" && exit 1)
	npm run stack:status --prefix resource-cx/localstack -- --only $(SERVICES)

# Tail LocalStack logs
stack-logs:
	npm run stack:logs --prefix resource-cx/localstack $(if $(SERVICE),-- $(SERVICE),)

# Restart a specific LocalStack service
stack-restart-one:
	npm run stack:restart:one --prefix resource-cx/localstack -- $(SERVICE)

# Stop localstack
stack-stop:
	npm run stack:stop --prefix resource-cx/localstack $(if $(filter 1 true yes,$(RETAIN_ELASTIC_STATE)),-- --retain-elastic-state,)

stack-stop-only:
	@test -n "$(SERVICES)" || (echo "SERVICES is required, e.g. make stack-stop-only SERVICES=ai-data,localakv" && exit 1)
	npm run stack:stop --prefix resource-cx/localstack -- --only $(SERVICES)

###
# CX Services Management
###

# Install dependencies for CX services
cx-install:
	./resource-cx/scripts/install.sh

# Apply local CX product setup config
cx-bootstrap-local:
	./resource-cx/scripts/bootstrap-local.sh

# Create local CX internal admin user
cx-create-internal-user-local:
	@test -n "$(EMAIL)" || (echo "EMAIL is required, e.g. make cx-create-internal-user-local EMAIL=user@example.com" && exit 1)
	./resource-cx/scripts/create-internal-user-local.sh "$(EMAIL)"

# Create local CX first org with NextGen connections
cx-create-first-org-local:
	@test -n "$(EMAIL)" || (echo "EMAIL is required, e.g. make cx-create-first-org-local EMAIL=user@example.com" && exit 1)
	@NEXTGEN_SQL_HOST="$(NEXTGEN_SQL_HOST)" \
	NEXTGEN_SQL_PORT="$(NEXTGEN_SQL_PORT)" \
	NEXTGEN_SQL_USER="$(NEXTGEN_SQL_USER)" \
	NEXTGEN_SQL_DATABASE="$(NEXTGEN_SQL_DATABASE)" \
	NEXTGEN_SMB_HOST="$(NEXTGEN_SMB_HOST)" \
	NEXTGEN_SMB_PORT="$(NEXTGEN_SMB_PORT)" \
	NEXTGEN_SMB_USER="$(NEXTGEN_SMB_USER)" \
	NEXTGEN_SMB_SHARE="$(NEXTGEN_SMB_SHARE)" \
	  ./resource-cx/scripts/create-first-org-local.sh "$(EMAIL)" "$(ORG_NAME)"

# Start LocalStack with CX services (requires ENV; preset is fixed to cx)
cx-start-dev:
	npm run stack:build:start --prefix resource-cx/localstack -- --preset cx $(if $(ENV),--env $(ENV),) $(if $(CUSTOMER),--customer $(CUSTOMER),)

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
	./resource-cx/scripts/audit.sh $(if $(FIX),fix,) $(if $(FORCE),--force,)

# Enable Node.js debugger and port-forward for a specific CX service (SERVICE=...)
cx-debug-pod:
	@./resource-cx/scripts/enable-pod-debugger.sh $(SERVICE)

# Check whether a PR is included in a deployed service build/git-sha
cx-check-pr-deploy:
	@./resource-cx/scripts/check-pr-deployment.sh --pr $(PR) --service $(SERVICE) --env $(DEPLOY_ENV) $(if $(CONTEXT),--context $(CONTEXT),) $(if $(NAMESPACE),--namespace $(NAMESPACE),) $(if $(REPO),--repo $(REPO),)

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

# Generate or update shared Pydantic models
ai-generate-pydantic-models:
	./resource-ai/scripts/generate_pydantic_models.sh

# Generate SQLAlchemy and Pydantic models from JSON schemas for relational data service
ai-generate-relational-models:
	cd service-ai-relational-data && poetry run generate-sqlalchemy-models && poetry run generate-pydantic-models
