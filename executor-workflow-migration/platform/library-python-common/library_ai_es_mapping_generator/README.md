# Library AI ES Mapping Generator

A Python library for generating Elasticsearch mappings from JSON schemas.

## Features

- Reads JSON Schemas for complex objects (e.g., Claims)
- Generates base Elasticsearch mappings
- Applies configurable policy layer for:
  - Dynamic templates
  - Keyword/text field conventions
  - Nested object overrides

## Installation

```bash
poetry install
```

## Usage

### As a Library

```python
from library_ai_es_mapping_generator import generate_mapping, DefaultMappingPolicy

# Generate mapping from JSON schema
mapping = generate_mapping("path/to/schema.json")

# With custom policy
policy = DefaultMappingPolicy(
    keyword_fields=["status", "type"],
    text_fields=["description"],
    nested_fields=["items"]
)
mapping = generate_mapping("path/to/schema.json", policy)
```

### Command Line Interface

```bash
# Generate mappings for default service (service-ai-data)
poetry run generate-es-mappings

# Generate mappings for specific service directory
poetry run generate-es-mappings /path/to/service

# Or run directly with Python
poetry run python -c "from library_ai_es_mapping_generator.cli import main; main()"
```

### Docker/Build Integration

For Docker builds, use the CLI directly:

```bash
# In Dockerfile or build scripts
PYTHONPATH="/app" poetry run python -c "from library_ai_es_mapping_generator.cli import main; main()" /target/service/dir
```

## Development

```bash
# Install dependencies
poetry install

# Run tests
poetry run pytest

# Run linting
poetry run ruff check
```

## File Structure

```
library_ai_es_mapping_generator/
├── __init__.py              # Main exports
├── generator.py             # Core mapping generation
├── policy.py               # Policy configuration
├── cli.py                  # Command line interface
└── generate_mappings.py    # Main generation script
```
