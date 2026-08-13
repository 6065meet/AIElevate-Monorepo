# service-ai-data/Makefile
# Service-specific Makefile configuration + shared targets

# Service Configuration
SERVICE_NAME := service-ai-data
SERVICE_PORT := 8001

.PHONY: help generate-mappings
help: help-common
	@echo ""
	@echo "  Data Service Specific:"
	@echo "    make generate-mappings - Generate Elasticsearch mappings"

generate-mappings:
	poetry run generate-mappings

# Include shared Makefile targets from resource-ai/scripts
include $(shell cd $(dir $(lastword $(MAKEFILE_LIST))).. && pwd)/resource-ai/scripts/makefile.common
