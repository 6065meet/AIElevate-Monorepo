# Default target
help:
	@echo "Available commands:"
	@echo "  make cx-install         			- Install dependencies for all CX services"
	@echo "  make cx-start-dev       			- Start CX development stack"
	@echo "  make cx-start-localstack			- Start local stack with scenario selection"
	@echo "  make cx-start-localstack scenario=name	- Start with specific scenario (e.g., scenario=onprem-onboarding-freshinstall)"
	@echo "  make cx-start-localstack skip-cleanup=1	- Start without pre-start cleanup (preserve data)"
	@echo "  make cx-revert-localstack			- Revert LocalStack .env configurations"
	@echo "  make cx-teardown-localstack			- Manual cleanup after stopping (configurable)"
	@echo "  make cx-check-code      			- Run CX service code checks"
	@echo "  make cx-build-resources 			- Build CX common resources"
	@echo "  make cx-generate-column-ids			- Generate column ID constants from metadata"
	@echo "  make cx-test            			- Test main CX services and libraries"
	@echo "  make cx-audit            			- Audit main CX services and libraries"
	@echo "  make cx-debug-pod service-name		- Enable Node.js debugger on pod and port-forward (e.g., make cx-debug-pod service-ux-api-webapp)"
	@echo "  make es-start           			- Start Elasticsearch stack"
	@echo "  make es-stop            			- Stop Elasticsearch stack"
	@echo "  make es-destroy         			- Stop and remove all Elasticsearch data"
	@echo "  make ai-install         			- Install Python dependencies for all AI services"
	@echo "  make ai-generate-es-mapping			- Generate/update ES mappings"

###
# CX Service Management
###

cx-install:
	./resource-cx/scripts/install.sh

cx-start-dev:
	npm run start:dev --prefix resource-cx

cx-start-localstack:
	@SKIP_CLEANUP_FLAG=""; \
	if [ "$(skip-cleanup)" = "1" ] || [ "$(SKIP_CLEANUP)" = "1" ]; then \
		SKIP_CLEANUP_FLAG="--skip-cleanup"; \
	fi; \
	if [ -n "$(scenario)" ]; then \
		./resource-cx/localstack/start.sh --scenario "$(scenario)" $$SKIP_CLEANUP_FLAG; \
	elif [ -n "$(SCENARIO)" ]; then \
		./resource-cx/localstack/start.sh --scenario "$(SCENARIO)" $$SKIP_CLEANUP_FLAG; \
	else \
		./resource-cx/localstack/start.sh $$SKIP_CLEANUP_FLAG; \
	fi

cx-revert-localstack:
	./resource-cx/localstack/revert.sh

cx-teardown-localstack:
	./resource-cx/localstack/cleanup.sh

cx-check-code:
	npm run check:code --prefix resource-cx

cx-build-resources:
	npm run build:resources --prefix resource-cx

cx-generate-column-ids:
	npm run generate:column-ids --prefix library-nodejs-common/library-common-resources

cx-test:
	npm run test --prefix resource-cx

cx-audit:
	./resource-cx/scripts/audit.sh

cx-debug-pod:
	@./resource-cx/scripts/enable-pod-debugger.sh $(filter-out cx-debug-pod,$(MAKECMDGOALS))

%:
	@:

cx-sync-selectors:
	npm run sync:selectors --prefix resource-cx

###
# Elasticsearch Management
###

es-start: # Start Elasticsearch stack
	docker compose -f resource-cx/elastic/docker-compose.elastic.yml up -d

es-stop: # Stop Elasticsearch stack
	docker compose -f resource-cx/elastic/docker-compose.elastic.yml down

es-destroy: # Stop and remove all Elasticsearch data
	docker compose -f resource-cx/elastic/docker-compose.elastic.yml down -v

###
# AI Services Management
###

ai-install:
	./resource-ai/scripts/install.sh

ai-generate-es-mapping:
	./resource-ai/scripts/generate_es_mappings.sh

