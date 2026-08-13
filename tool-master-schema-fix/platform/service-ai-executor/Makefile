# service-ai-executor/Makefile
# Service-specific Makefile configuration + shared targets

# Service Configuration
SERVICE_NAME := service-ai-executor
SERVICE_PORT := 8005

.PHONY: help
help: help-common

# Include shared Makefile targets from resource-ai/scripts
include $(shell cd $(dir $(lastword $(MAKEFILE_LIST))).. && pwd)/resource-ai/scripts/makefile.common
