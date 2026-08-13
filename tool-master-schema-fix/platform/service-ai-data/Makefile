# service-ai-data/Makefile
# Service-specific Makefile configuration + shared targets

# Service Configuration
SERVICE_NAME := service-ai-data
SERVICE_PORT := 8001

.PHONY: help generate-mappings fix-import-order start-local start-pf
help: help-common
	@echo ""
	@echo "  Data Service Specific:"
	@echo "    make generate-mappings - Generate Elasticsearch mappings"
	@echo "    make start-local - Start with local/stubbed dependencies"
	@echo "    make start-pf - Start against localhost port-forwarded dependencies"
	@echo "    make fix-import-order - Fix Python import order (Ruff/isort)"

start-local:
	AKV_MODE=local \
	LOCAL_AKV_BASE_URL=http://localhost:3700 \
	CONNECTIONS_MODE=stub \
	FEATURE_FLAGS_MODE=stub \
	REDIS_URL=redis://localhost:6379 \
	REDIS_KEY_PREFIX=$(SERVICE_NAME):local:$${USER:-local} \
	poetry run uvicorn app.main:app --port $(SERVICE_PORT) --reload

start-pf:
	AKV_MODE=remote \
	CONNECTIONS_MODE=remote \
	CONNECTIONS_SERVICE_URL=http://localhost:8003 \
	FEATURE_FLAGS_MODE=remote \
	REDIS_URL=redis://localhost:6379 \
	REDIS_KEY_PREFIX=$(SERVICE_NAME):port-forward:$${USER:-local} \
	poetry run uvicorn app.main:app --port $(SERVICE_PORT) --reload

generate-mappings:
	poetry run generate-mappings
