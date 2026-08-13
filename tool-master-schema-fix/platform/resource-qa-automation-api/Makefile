SHELL := /usr/bin/env bash

QA_SCRIPT := scripts/qa-container.sh
BEHAVE_ARGS ?=

.PHONY: help create-container run enter-container status destroy-container

help:
	@echo "QA automation Docker helpers"
	@echo
	@echo "Targets:"
	@echo "  create-container  Create/start the reusable container and install deps"
	@echo "  run               Run behave inside the container"
	@echo "  enter-container   Open a shell inside the container"
	@echo "  status            Show container status"
	@echo "  destroy-container Stop and remove the reusable container"
	@echo
	@echo "Variables:"
	@echo "  QA_CONTAINER_NAME   Container name, default: qa-automation"
	@echo "  QA_CONTAINER_IMAGE  Container image, default: Playwright Python noble"
	@echo "  QA_CONTAINER_NETWORK Docker network mode, default: auto"
	@echo "  ENV_FILE            Local env file, default: .env.local"
	@echo "  QA_OUTPUT_FILE      Test output log, default: qa-output.log"
	@echo "  BEHAVE_ARGS         Arguments passed to behave by the run target"

create-container:
	$(QA_SCRIPT) create-container

run:
	$(QA_SCRIPT) run $(BEHAVE_ARGS)

enter-container:
	$(QA_SCRIPT) enter-container

status:
	$(QA_SCRIPT) status

destroy-container:
	$(QA_SCRIPT) destroy-container
