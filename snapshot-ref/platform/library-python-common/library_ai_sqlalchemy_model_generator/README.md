# 📌 Purpose

This package provides a **SQLAlchemy model generator** for automatically creating SQLAlchemy ORM models from JSON schemas. It ensures **consistency** between schema definitions and database models across all services in the **Ailevate monorepo**.

---

## 📌 Features

✔ **Automated SQLAlchemy Model Generation** – Creates ORM models directly from JSON schemas  
✔ **Schema-Driven Development** – Single source of truth for data structures  
✔ **CLI Support** – Command-line interface for easy automation  
✔ **Library Integration** – Can be used programmatically in Python code  
✔ **Structured Logging** – Integrated with Ailevate logging standards  
✔ **Type Safety** – Generates fully typed SQLAlchemy models with Mapped annotations  
✔ **Batch Generation** – Generate multiple models from schema directories  
✔ **Smart Type Mapping** – Auto-detects UUIDs, enums, foreign keys, timestamps

---

## 🚀 Installation

Since this package is part of the **Ailevate monorepo**, install it as an **editable dependency** in your service:

```bash
poetry add ../library-python-common/library_ai_sqlalchemy_model_generator --dev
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

### Quick Start - Generate SQLAlchemy Models

The simplest way to generate models is to run the generation script from the library directory:

```bash
# Navigate to the library directory
cd library-python-common/library_ai_sqlalchemy_model_generator

# Generate models from the monorepo schemas
poetry run generate-sqlalchemy-models
```

This will generate individual model files in the `generated_models/` directory within the library, making them available for import:

```python
from library_ai_sqlalchemy_model_generator.generated_models import (
    User,
    Role,
    Team,
    # ... other models
)
```

### Command Line Interface

The package provides a CLI tool for generating models:

```bash
# Generate from single schema file
poetry run python -m library_ai_sqlalchemy_model_generator.cli --input schema.json --output models.py

# Generate from directory of schemas
poetry run python -m library_ai_sqlalchemy_model_generator.cli --input schemas/ --output models/

# Generate with custom table name
poetry run python -m library_ai_sqlalchemy_model_generator.cli --input api.json --output model.py --table-name custom_table

# Enable verbose logging
poetry run python -m library_ai_sqlalchemy_model_generator.cli --input schema.json --output models.py --verbose
```

### Custom Model Generation

The library exposes the `SQLAlchemyModelGenerator` class for programmatic use:

```python
from library_ai_sqlalchemy_model_generator import SQLAlchemyModelGenerator

# Initialize the generator
generator = SQLAlchemyModelGenerator()

# Generate from single schema
generator.generate_from_schema(
    schema_path="path/to/schema.json",
    output_path="path/to/output.py",
    table_name="custom_table"  # Optional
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

For your own services, add to your service's `pyproject.toml`:

```toml
[tool.poetry.scripts]
generate-sqlalchemy-models = "scripts.generate_sqlalchemy_models:main"
```

Then create a `scripts/generate_sqlalchemy_models.py` file:

```python
"""Generate SQLAlchemy models from JSON schemas."""

from pathlib import Path
from library_ai_sqlalchemy_model_generator import SQLAlchemyModelGenerator


def main():
    """Generate SQLAlchemy models from JSON schemas."""
    service_root = Path(__file__).parent.parent
    # Specify your schema directory (adjust path as needed)
    schemas_dir = service_root.parent / "library-schemas-common" / "your-domain"
    output_file = service_root / "app" / "models" / "models.py"

    generator = SQLAlchemyModelGenerator()
    
    print(f"Generating SQLAlchemy models from: {schemas_dir}")
    print(f"Output file: {output_file}")

    # Generate single consolidated models file
    generator.generate_consolidated_models(
        schema_dir=str(schemas_dir),
        output_path=str(output_file),
        pattern="*.json",
    )

    print("✅ Successfully generated SQLAlchemy models!")


if __name__ == "__main__":
    main()
```

---

## 📦 Type Mapping

The generator intelligently maps JSON schema types to SQLAlchemy types:

| JSON Schema Type | Format | SQLAlchemy Type |
|-----------------|--------|-----------------|
| `string` with `format: uuid` | UUID | `UUID(as_uuid=True)` |
| `string` with `format: email` | Email | `String(255)` |
| `string` with `format: date-time` | DateTime | `DateTime(timezone=True)` |
| `string` with `maxLength` | Text | `String(N)` |
| `string` with `enum` | Enum | `Enum(EnumClass)` |
| `integer` | - | `Integer` |
| `number` | - | `Float` |
| `boolean` | - | `Boolean` |

### Special Field Detection

- **Foreign Keys**: Fields ending with `_id` are automatically detected
- **Timestamps**: `created_at` and `updated_at` trigger `TimestampMixin`
- **Primary Keys**: `id` field is inherited from `BaseModel`

---

## 📋 Generated Model Structure

Given a JSON schema like:

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "title": "User",
  "description": "User account for platform access",
  "type": "object",
  "properties": {
    "id": { "type": "string", "format": "uuid" },
    "email": { "type": "string", "format": "email" },
    "first_name": { "type": "string", "maxLength": 100 },
    "status": { "type": "string", "enum": ["active", "inactive"] },
    "created_at": { "type": "string", "format": "date-time" },
    "updated_at": { "type": "string", "format": "date-time" }
  },
  "required": ["email", "first_name", "status"]
}
```

Generates:

```python
"""
Auto-generated by library_ai_sqlalchemy_model_generator. Do not edit manually.

Generated from schema: user.json
Generator: Ailevate SQLAlchemy Model Generator
"""

from sqlalchemy import String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import BaseModel, TimestampMixin


class User(BaseModel, TimestampMixin):
    """User account for platform access"""

    __tablename__ = "user"

    email: Mapped[str] = mapped_column(String(255), nullable=False)
    first_name: Mapped[str] = mapped_column(String(100), nullable=False)
    status: Mapped[StatusEnum] = mapped_column(Enum(StatusEnum), nullable=False)
```

---

## 🧪 Testing

Run the test suite:

```bash
# Run tests
poetry run pytest

# Run tests with coverage
poetry run pytest --cov=library_ai_sqlalchemy_model_generator

# Run specific test file
poetry run pytest tests/test_core_generator.py
```

---

## 🔍 Workflow Integration

### Development Workflow

1. **Define JSON schema** in `library-schemas-common/your-domain/`
2. **Add schema to config** in `sqlalchemy_scripts/generate_sqlalchemy_models.py` (MODELS_TO_GENERATE list)
3. **Generate SQLAlchemy models** by running `poetry run generate-sqlalchemy-models` from the library directory
4. **Generate Pydantic models** with `library_ai_pydantic_model_generator`
5. **Create Alembic migration** if database changes needed
6. **Implement service logic** using generated models

---

## ⚠️ Important Notes

### Do Not Edit Generated Files

Generated model files contain this warning:

```python
"""
Auto-generated by library_ai_sqlalchemy_model_generator. Do not edit manually.
```

Always modify the source JSON schemas and regenerate models.

### Base Classes Required

Generated models expect these base classes to exist in your service:

```python
# app/models/base.py
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column
from sqlalchemy.dialects.postgresql import UUID
import uuid

class Base(DeclarativeBase):
    pass

class BaseModel(Base):
    __abstract__ = True
    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True)

class TimestampMixin:
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
```

