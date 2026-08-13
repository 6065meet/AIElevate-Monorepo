.PHONY: help cx-install cx-start-dev cx-check-code cx-build-resources ai-install

# Default target
help:
	@echo "Available commands:"
	@echo "  make cx-install         - Install dependencies for all CX services"
	@echo "  make cx-start-dev       - Start CX development stack"
	@echo "  make cx-check-code      - Run CX service code checks"
	@echo "  make cx-build-resources - Build CX common resources"
	@echo "  make cx-test            - Test main CX services and libraries"
	@echo "  make ai-install         - Install Python dependencies for all AI services"

cx-install:
	./resource-cx/install.sh

cx-start-dev:
	npm run start:dev --prefix resource-cx

cx-check-code:
	npm run check:code --prefix resource-cx

cx-build-resources:
	npm run build:resources --prefix resource-cx

cx-test:
	npm run test --prefix resource-cx

ai-install:
	@echo "Installing Python dependencies for all AI services..."
	@for dir in service-ai-*; do \
		if [ -d "$$dir" ]; then \
			echo "Installing dependencies in $$dir"; \
			(cd "$$dir" && poetry install); \
		fi \
	done
