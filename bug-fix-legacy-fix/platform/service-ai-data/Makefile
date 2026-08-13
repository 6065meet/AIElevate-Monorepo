.PHONY: help start debug debug-break test generate-mappings install clean lint

help:
	@echo "Available commands:"
	@echo "  make start           - Start the service normally"
	@echo "  make debug           - Start the service with debugger (attach manually)"
	@echo "  make debug-break     - Start the service with debugger and wait for client"
	@echo "  make test            - Run tests"
	@echo "  make lint            - Run ruff linter and auto-fix issues"
	@echo "  make generate-mappings - Generate Elasticsearch mappings"
	@echo "  make install         - Install dependencies with Poetry"
	@echo "  make clean           - Clean up Python cache files"

start:
	poetry run uvicorn app.main:app --port 8002 --reload

debug:
	poetry run python -m debugpy --listen 0.0.0.0:5678 -m uvicorn app.main:app --port 8002 --reload

debug-break:
	poetry run python -m debugpy --listen 0.0.0.0:5678 --wait-for-client -m uvicorn app.main:app --port 8002 --reload

test:
	poetry run pytest

lint:
	poetry run ruff check . --fix

generate-mappings:
	poetry run generate-mappings

install:
	poetry install

clean:
	find . -type d -name "__pycache__" -exec rm -rf {} +
	find . -type f -name "*.pyc" -delete
	find . -type f -name "*.pyo" -delete
	find . -type d -name "*.egg-info" -exec rm -rf {} +
	find . -type d -name ".pytest_cache" -exec rm -rf {} +
