# 📌 Purpose

This package provides a **Pydantic model generator** for automatically creating Pydantic v2 models from JSON schemas using the `datamodel-code-generator` library. It ensures **consistency** between schema definitions and Python data models across all services in the **Ailevate monorepo**.

---

## 📌 Features

✔ **Automated Pydantic v2 Model Generation** – Creates models directly from JSON schemas  
✔ **Built on `datamodel-code-generator`** – Reliable and well-maintained code generation  
✔ **CLI Support** – Command-line interface for easy automation  
✔ **Library Integration** – Can be used programmatically in Python code  
✔ **Structured Logging** – Integrated with Ailevate logging standards  
✔ **Type Safety** – Generates fully typed Pydantic models with validation  
✔ **Batch Generation** – Generate multiple models from schema directories  
✔ **Custom Class Names** – Override default class names for generated models

---

## 🚀 Installation

Since this package is part of the **Ailevate monorepo**, install it as an **editable dependency** in your service:

```bash
poetry add ../library-python-common/library_ai_pydantic_model_generator --dev
```

If you have some Python version issues, try updating the Python range version by updating the file `pyproject.toml` of your service:

```toml
python = ">=3.9,<4.0"
```

Run:

```bash
poetry install
```

---

## 📌 Usage

### Quick Start - Generate Models for the Library

The simplest way to use this library is to generate the standard models it provides:

```bash
# Navigate to the library directory
cd library-python-common/library_ai_pydantic_model_generator

# Generate models from the monorepo schemas
poetry run generate-pydantic-models

```

This will generate models in the `pydantic_generated_models/` directory which you can then import:

```python
from library_ai_pydantic_model_generator.pydantic_generated_models import (
    Claim,
    Workflow,
    # ... other generated models
)
```

### Command Line Interface

The package provides a CLI tool for generating models:

```bash
# Generate from single schema file
poetry run python -m library_ai_pydantic_model_generator.cli --input schema.json --output models.py

# Generate from directory of schemas
poetry run python -m library_ai_pydantic_model_generator.cli --input schemas/ --output models/

# Generate with custom class name
poetry run python -m library_ai_pydantic_model_generator.cli --input api.yaml --output model.py --class-name ApiModel

# Enable verbose logging
poetry run python -m library_ai_pydantic_model_generator.cli --input schema.json --output models.py --verbose
```

#### CLI Options

- `--input`: Path to JSON schema file or directory (required)
- `--output`: Path for generated Python file or directory (required)
- `--class-name`: Optional custom class name for the root model
- `--pattern`: File pattern for multiple schemas (default: `*.json`)
- `--verbose`: Enable verbose logging

### Custom model generation

The library exposes the `PydanticModelGenerator` class if you need to generate models from JSON schemas that would be not in `library-schemas-common` (which should be rare).

```python
from library_ai_pydantic_model_generator import PydanticModelGenerator

# Initialize the generator
generator = PydanticModelGenerator()

# Generate from single schema
generator.generate_from_schema(
    schema_path="path/to/schema.json",
    output_path="path/to/output.py",
    class_name="MyModel"  # Optional
)

# Generate from multiple schemas
generator.generate_from_multiple_schemas(
    schema_dir="path/to/schemas/",
    output_dir="path/to/output/",
    pattern="*.json"
)
```

---

## 🔧 Integration with Poetry Scripts

The library automatically provides the `generate-pydantic-models` command when installed as a dependency. Once you've added this library to your service with `poetry add`, you can immediately use:

```toml
[tool.poetry.scripts]
generate-pydantic-models = "pydantic_scripts.generate_pydantic_models:main"
```

The library automatically provides this script when installed as a dependency.

---

## 📦 Dependencies

- **datamodel-code-generator**: Core library for code generation
- **pydantic**: For Pydantic v2 model support
- **library-ai-logging**: Ailevate logging utilities

---

## 🧪 Testing

Run the test suite:

```bash
# Run tests
poetry run pytest

# Run tests with coverage
poetry run pytest --cov=library_ai_pydantic_model_generator

# Run linting
poetry run ruff check
poetry run mypy library_ai_pydantic_model_generator
```

---

## 📝 Examples

See `examples/example.py` for comprehensive usage examples including:

- Basic model generation from JSON schemas
- Batch generation from multiple schemas  
- Model validation and error handling
- Real-world usage patterns
- Integration examples

Run the examples:

```bash
poetry run python examples/example.py
```

---

## 🔍 Generated Model Features

The generated Pydantic models include:

- **Type annotations** from JSON schema types
- **Field descriptions** from schema descriptions  
- **Validation rules** from schema constraints
- **Enum handling** for string literals
- **Optional field support** based on required fields
- **Nested model support** for object references
- **Union type support** using modern `X | Y` syntax
- **Generic container types** (e.g., `list` instead of `List`)

---

## 🏗️ Architecture

### Core Components

- **`core_generator.py`**: Main `PydanticModelGenerator` class with schema processing logic
- **`batch_generator.py`**: Utilities for batch generation and `__init__.py` management  
- **`cli.py`**: Command-line interface implementation
- **`scripts/generate_models.py`**: Library-specific model generation script

### Generated Structure

```
library_ai_pydantic_model_generator/
├── pydantic_generated_models/          # Auto-generated models from monorepo schemas
│   ├── __init__.py           # Auto-generated imports
│   ├── claims.py             # Generated from claims/claim.json
│   └── workflows.py          # Generated from workflows/workflow.json
├── library_ai_pydantic_model_generator/  # Source code
└── examples/                 # Usage examples
    └── example.py            # Comprehensive examples
```

---

## ⚠️ Notes

- Requires Python 3.9+
- Supports JSON Schema draft 2020-12
- Generated models are compatible with Pydantic v2
- Logging follows Ailevate standards using `structlog`
- The `pydantic_generated_models/` directory is auto-managed - do not edit manually
- Use the `poetry run generate-pydantic-models` command to regenerate models after schema changes
