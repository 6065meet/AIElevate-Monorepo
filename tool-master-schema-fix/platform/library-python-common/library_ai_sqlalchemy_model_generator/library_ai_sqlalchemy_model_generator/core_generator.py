"""Core generator for creating SQLAlchemy models from JSON schemas."""

import json
from pathlib import Path
from typing import Any

import structlog
from jinja2 import Template
from library_ai_logging import setup_logging

# Ensure logging is configured
setup_logging("sqlalchemy-model-generator")
log = structlog.get_logger()


class SQLAlchemyModelGenerator:
    """Generator for creating SQLAlchemy ORM models from JSON schemas."""

    def __init__(self) -> None:
        """Initialize the generator."""
        self.log = log.bind(service="sqlalchemy-model-generator")

    def generate_from_schema(
        self,
        schema_path: str | Path,
        output_path: str | Path,
        table_name: str | None = None,
    ) -> None:
        """Generate SQLAlchemy model from a JSON schema file.

        Args:
            schema_path: Path to the JSON schema file
            output_path: Path where the generated Python file will be saved
            table_name: Optional table name (defaults to snake_case of schema title)

        """
        schema_path = Path(schema_path)
        output_path = Path(output_path)

        self.log.info(
            "Generating SQLAlchemy model",
            schema_path=str(schema_path),
            output_path=str(output_path),
            table_name=table_name,
        )

        if not schema_path.exists():
            raise FileNotFoundError(f"Schema file not found: {schema_path}")

        # Create output directory if it doesn't exist
        output_path.parent.mkdir(parents=True, exist_ok=True)

        try:
            # Load JSON schema
            with open(schema_path, encoding="utf-8") as f:
                schema = json.load(f)

            # Generate model code
            model_code = self._generate_model_code(schema, schema_path, table_name)

            # Write to output file
            output_path.write_text(model_code, encoding="utf-8")

            self.log.info(
                "Successfully generated SQLAlchemy model", output_path=str(output_path)
            )

        except Exception as e:
            self.log.error(
                "Failed to generate SQLAlchemy model",
                error=str(e),
                schema_path=str(schema_path),
            )
            raise

    def generate_from_multiple_schemas(
        self,
        schema_dir: str | Path,
        output_dir: str | Path,
        pattern: str = "*.json",
    ) -> None:
        """Generate SQLAlchemy models from multiple JSON schema files.

        Args:
            schema_dir: Directory containing JSON schema files
            output_dir: Directory where generated Python files will be saved
            pattern: File pattern to match (default: "*.json")

        """
        schema_dir = Path(schema_dir)
        output_dir = Path(output_dir)

        self.log.info(
            "Generating models from multiple schemas",
            schema_dir=str(schema_dir),
            output_dir=str(output_dir),
            pattern=pattern,
        )

        if not schema_dir.exists():
            raise FileNotFoundError(f"Schema directory not found: {schema_dir}")

        # Create output directory if it doesn't exist
        output_dir.mkdir(parents=True, exist_ok=True)

        schema_files = list(schema_dir.glob(pattern))
        if not schema_files:
            self.log.warning(
                "No schema files found", schema_dir=str(schema_dir), pattern=pattern
            )
            return

        for schema_file in schema_files:
            output_file = output_dir / f"{schema_file.stem}.py"
            self.generate_from_schema(schema_file, output_file)

        self.log.info(
            "Completed generating models from multiple schemas",
            files_processed=len(schema_files),
        )

    def generate_consolidated_models(
        self,
        schema_dir: str | Path,
        output_path: str | Path,
        pattern: str = "*.json",
    ) -> None:
        """Generate all SQLAlchemy models into a single consolidated file.

        Args:
            schema_dir: Directory containing JSON schema files
            output_path: Path where the consolidated Python file will be saved
            pattern: File pattern to match (default: "*.json")

        """
        schema_dir = Path(schema_dir)
        output_path = Path(output_path)

        self.log.info(
            "Generating consolidated models file",
            schema_dir=str(schema_dir),
            output_path=str(output_path),
            pattern=pattern,
        )

        if not schema_dir.exists():
            raise FileNotFoundError(f"Schema directory not found: {schema_dir}")

        # Create output directory if it doesn't exist
        output_path.parent.mkdir(parents=True, exist_ok=True)

        schema_files = sorted(list(schema_dir.glob(pattern)))
        if not schema_files:
            self.log.warning(
                "No schema files found", schema_dir=str(schema_dir), pattern=pattern
            )
            return

        # Process all schemas and collect models, imports, and enums
        context = self._process_schemas_for_consolidation(schema_files)

        # Generate consolidated file
        consolidated_code = self._generate_consolidated_file(
            context["all_imports"],
            context["all_enums"],
            context["all_models"],
            schema_files,
            context["has_datetime"],
            context["has_timestamp_mixin"],
            context["has_foreign_key"],
            context["has_postgresql_enums"],
            context.get("has_jsonb", False),
            context.get("has_server_default", False),
        )

        # Write to output file
        output_path.write_text(consolidated_code, encoding="utf-8")

        self.log.info(
            "Successfully generated consolidated models file",
            output_path=str(output_path),
            models_count=len(context["all_models"]),
        )

    def _process_schemas_for_consolidation(
        self, schema_files: list[Path]
    ) -> dict[str, Any]:
        """Process multiple schema files and collect models, imports, and enums.

        Args:
            schema_files: List of schema file paths to process

        Returns:
            Dictionary containing all_models, all_imports, all_enums, and flags

        """
        all_models = []
        all_imports = set()
        all_enums = []
        all_enum_defs = {}  # Track enum definitions by name
        has_datetime = False
        has_timestamp_mixin = False
        has_foreign_key = False
        has_postgresql_enums = False
        has_jsonb = False
        has_server_default = False

        for schema_file in schema_files:
            self.log.debug("Processing schema", schema_file=str(schema_file))

            with open(schema_file, encoding="utf-8") as f:
                schema = json.load(f)

            title = schema.get("title", "Model")
            description = schema.get("description", "")
            properties = schema.get("properties", {})
            required = schema.get("required", [])
            table_name = self._to_snake_case(title)

            # Parse fields
            fields = self._parse_fields(properties, required)

            # Collect imports from fields
            field_flags = self._collect_imports_from_fields(fields, all_imports)
            has_datetime = has_datetime or field_flags["has_datetime"]
            has_foreign_key = has_foreign_key or field_flags["has_foreign_key"]
            has_postgresql_enums = (
                has_postgresql_enums or field_flags["has_postgresql_enums"]
            )
            has_jsonb = has_jsonb or field_flags.get("has_jsonb", False)
            has_server_default = has_server_default or any(
                f.get("server_default") for f in fields
            )

            # Collect and deduplicate enums
            self._collect_enums_from_properties(
                properties, title, fields, all_enum_defs, all_enums
            )

            # Determine if timestamp mixin is needed
            needs_timestamp = any(
                f["name"] in ["created_at", "updated_at"] for f in fields
            )
            if needs_timestamp:
                has_timestamp_mixin = True

            # Generate model class
            model_code = self._generate_model_class(
                class_name=title,
                table_name=table_name,
                description=description,
                fields=fields,
                needs_timestamp=needs_timestamp,
            )
            all_models.append(model_code)

        return {
            "all_models": all_models,
            "all_imports": all_imports,
            "all_enums": all_enums,
            "has_datetime": has_datetime,
            "has_timestamp_mixin": has_timestamp_mixin,
            "has_foreign_key": has_foreign_key,
            "has_postgresql_enums": has_postgresql_enums,
            "has_jsonb": has_jsonb,
            "has_server_default": has_server_default,
        }

    def _collect_imports_from_fields(
        self, fields: list[dict[str, Any]], all_imports: set[str]
    ) -> dict[str, bool]:
        """Collect required SQLAlchemy imports from field definitions.

        Args:
            fields: List of field definitions
            all_imports: Set to add imports to (modified in place)

        Returns:
            Dictionary with has_datetime, has_foreign_key, and
            has_postgresql_enums flags

        """
        has_datetime = False
        has_foreign_key = False
        has_postgresql_enums = False

        has_jsonb = False

        for field in fields:
            # Check if field uses datetime or date python type
            if field["python_type"] in ("datetime", "date"):
                has_datetime = True

            # Collect SQLAlchemy type imports
            sa_type = field["sa_type"]
            if "String" in sa_type or "Text" in sa_type:
                all_imports.add("String")
                all_imports.add("Text")
            elif "Integer" in sa_type:
                all_imports.add("Integer")
            elif "Float" in sa_type:
                all_imports.add("Float")
            elif "Boolean" in sa_type:
                all_imports.add("Boolean")
            elif "DateTime" in sa_type:
                all_imports.add("DateTime")
            elif sa_type == "Date":  # Exact match for Date type
                all_imports.add("Date")
            elif "UUID" in sa_type:
                pass  # UUID is imported separately
            elif "PostgreSQLEnum" in sa_type:
                has_postgresql_enums = True
            elif "Enum" in sa_type:
                all_imports.add("Enum")
            elif sa_type == "JSONB":
                has_jsonb = True

            # Check if ForeignKey is used
            if "ForeignKey" in sa_type:
                has_foreign_key = True

        return {
            "has_datetime": has_datetime,
            "has_foreign_key": has_foreign_key,
            "has_postgresql_enums": has_postgresql_enums,
            "has_jsonb": has_jsonb,
        }

    def _collect_enums_from_properties(
        self,
        properties: dict[str, Any],
        title: str,
        fields: list[dict[str, Any]],
        all_enum_defs: dict[str, tuple[str, ...]],
        all_enums: list[str],
    ) -> None:
        """Collect and deduplicate enum definitions from schema properties.

        Args:
            properties: Schema properties dict
            title: Model class title
            fields: List of field definitions (modified in place)
            all_enum_defs: Dict tracking enum definitions (modified in place)
            all_enums: List of enum code strings (modified in place)

        """
        for prop_name, prop_def in properties.items():
            if prop_name in ["id", "created_at", "updated_at"]:
                continue

            enum_values = prop_def.get("enum")
            if not enum_values:
                continue

            # Get or create enum name with deduplication
            enum_name = self._get_or_create_enum_name(
                prop_name, title, enum_values, all_enum_defs
            )

            # Generate enum definition if it's new
            enum_values_tuple = tuple(enum_values)
            if enum_name not in all_enum_defs:
                all_enum_defs[enum_name] = enum_values_tuple
                enum_def = self._generate_enum_class(enum_name, enum_values)
                all_enums.append(enum_def)

            # Update field to use the correct enum name
            for field in fields:
                if field["name"] == prop_name:
                    field["sa_type"] = f"SQLEnum({enum_name})"
                    field["python_type"] = enum_name

    def _get_or_create_enum_name(
        self,
        prop_name: str,
        title: str,
        enum_values: list[str],
        all_enum_defs: dict[str, tuple[str, ...]],
    ) -> str:
        """Get existing enum name or create a unique one.

        Args:
            prop_name: Property name
            title: Model class title
            enum_values: List of enum values
            all_enum_defs: Existing enum definitions

        Returns:
            Enum class name (either existing or new unique name)

        """
        base_enum_name = self._to_pascal_case(prop_name) + "Enum"
        enum_values_tuple = tuple(enum_values)

        # Check if this exact enum definition already exists
        for existing_name, existing_values in all_enum_defs.items():
            if existing_values == enum_values_tuple:
                return existing_name

        # Create unique name if there's a collision with different values
        enum_name = base_enum_name
        counter = 1
        while enum_name in all_enum_defs:
            enum_name = f"{title}{base_enum_name}"
            if enum_name in all_enum_defs:
                enum_name = f"{base_enum_name}{counter}"
                counter += 1

        return enum_name

    def _generate_model_code(
        self, schema: dict[str, Any], schema_path: Path, table_name: str | None
    ) -> str:
        """Generate Python code for SQLAlchemy model from schema.

        Args:
            schema: Parsed JSON schema
            schema_path: Path to schema file (for header comment)
            table_name: Optional table name override

        Returns:
            Generated Python code as string

        """
        title = schema.get("title", "Model")
        description = schema.get("description", "")
        properties = schema.get("properties", {})
        required = schema.get("required", [])

        # Determine table name
        if not table_name:
            table_name = self._to_snake_case(title)

        # Parse fields
        fields = self._parse_fields(properties, required)

        # Collect enum definitions from properties
        enums = []
        for prop_name, prop_def in properties.items():
            if prop_name in ["id", "created_at", "updated_at"]:
                continue
            enum_values = prop_def.get("enum")
            if enum_values:
                enum_name = self._to_pascal_case(prop_name) + "Enum"
                enum_code = self._generate_enum_class(enum_name, enum_values)
                enums.append(enum_code)

        # Determine which mixins and imports are needed
        # Check for timestamp fields in the original properties, not the filtered fields
        needs_timestamp = any(
            prop in ["created_at", "updated_at"] for prop in properties
        )
        has_relationships = any(f["is_foreign_key"] for f in fields)
        has_enums = len(enums) > 0
        has_date = any(f["sa_type"] == "Date" for f in fields)
        has_postgresql_enums = any("PostgreSQLEnum" in f["sa_type"] for f in fields)
        has_jsonb = any(f["sa_type"] == "JSONB" for f in fields)
        has_server_default = any(f.get("server_default") for f in fields)

        # Generate code using template
        template = self._get_model_template()
        code = template.render(
            schema_name=schema_path.name,
            class_name=title,
            table_name=table_name,
            description=description,
            fields=fields,
            needs_timestamp=needs_timestamp,
            has_relationships=has_relationships,
            has_enums=has_enums,
            has_date=has_date,
            has_postgresql_enums=has_postgresql_enums,
            has_jsonb=has_jsonb,
            has_server_default=has_server_default,
            enums=enums,
        )

        return code

    def _parse_fields(
        self, properties: dict[str, Any], required: list[str]
    ) -> list[dict[str, Any]]:
        """Parse schema properties into field definitions.

        Args:
            properties: Schema properties dict
            required: List of required field names

        Returns:
            List of field definition dicts

        """
        fields = []

        for prop_name, prop_def in properties.items():
            # Skip id, created_at, updated_at as they come from base classes
            if prop_name in ["id", "created_at", "updated_at"]:
                continue

            field_type = prop_def.get("type", "string")
            is_required = prop_name in required
            # Handle case where type is an array like ["string", "null"]
            if isinstance(field_type, list):
                # Filter out "null" and get the actual type
                non_null_types = [t for t in field_type if t != "null"]
                field_type = non_null_types[0] if non_null_types else "string"
                # If "null" was in the list, field is nullable
                if "null" in field_type or "null" in prop_def.get("type", []):
                    is_required = False
            
            field_format = prop_def.get("format")
            field_desc = prop_def.get("description", "")
            enum_values = prop_def.get("enum")
            max_length = prop_def.get("maxLength")
            is_unique = prop_def.get("uniqueItems", False)
            
            # Extract relationship metadata
            foreign_key_meta = prop_def.get("x-foreign-key")
            is_primary_key = prop_def.get("x-primary-key", False)
            postgresql_enum_type = prop_def.get("x-postgresql-enum-type")
            sqlalchemy_type_override = prop_def.get("x-sqlalchemy-type")

            # x-sqlalchemy-type takes priority — skip _map_type entirely
            if sqlalchemy_type_override:
                sa_type = sqlalchemy_type_override
                python_type = "Any"
                is_foreign_key = (
                    foreign_key_meta is not None or prop_name.endswith("_id")
                )
            else:
                # Determine SQLAlchemy column type
                sa_type, python_type, is_foreign_key = self._map_type(
                    field_type,
                    field_format,
                    enum_values,
                    max_length,
                    prop_name,
                    foreign_key_meta,
                    postgresql_enum_type,
                )

            server_default = prop_def.get("x-server-default")

            field_info = {
                "name": prop_name,
                "python_type": python_type,
                "sa_type": sa_type,
                "nullable": not is_required,
                "unique": is_unique,
                "description": field_desc,
                "is_foreign_key": is_foreign_key,
                "foreign_key_meta": foreign_key_meta,
                "is_primary_key": is_primary_key,
                "max_length": max_length,
                "sqlalchemy_type_override": sqlalchemy_type_override,
                "server_default": server_default,
            }

            fields.append(field_info)

        return fields

    def _map_type(
        self,
        field_type: str,
        field_format: str | None,
        enum_values: list[str] | None,
        max_length: int | None,
        field_name: str,
        foreign_key_meta: dict[str, Any] | None = None,
        postgresql_enum_type: str | None = None,
    ) -> tuple[str, str, bool]:
        """Map JSON schema type to SQLAlchemy type.

        Args:
            field_type: JSON schema type
            field_format: JSON schema format
            enum_values: Enum values if applicable
            max_length: Max length for strings
            field_name: Field name (to detect foreign keys)
            foreign_key_meta: x-foreign-key metadata from schema
            postgresql_enum_type: x-postgresql-enum-type metadata for
                PostgreSQL ENUM type name

        Returns:
            Tuple of (sqlalchemy_type, python_type, is_foreign_key)

        """
        # Check if this is explicitly marked as a foreign key via metadata
        is_foreign_key = foreign_key_meta is not None or field_name.endswith("_id")

        # Handle special formats first
        match field_format:
            case "uuid":
                return "UUID(as_uuid=True)", "UUID", is_foreign_key
            case "email":
                return f"String({max_length or 255})", "str", False
            case "date-time" | "datetime":
                return "DateTime(timezone=True)", "datetime", False
            case "date":
                return "Date", "date", False

        # Handle enums
        if enum_values:
            if postgresql_enum_type:
                # Use PostgreSQL ENUM type that already exists in the database
                enum_values_str = ", ".join([f'"{v}"' for v in enum_values])
                return (
                    f'PostgreSQLEnum({enum_values_str}, '
                    f'name="{postgresql_enum_type}", create_type=False)',
                    "str",
                    False,
                )
            else:
                # Use Python Enum (legacy behavior)
                enum_name = self._to_pascal_case(field_name) + "Enum"
                return f"SQLEnum({enum_name})", enum_name, False

        # Handle basic types
        match field_type:
            case "string":
                sa_type = f"String({max_length or 255})" if max_length else "Text"
                return sa_type, "str", is_foreign_key
            case "integer":
                return "Integer", "int", is_foreign_key
            case "number":
                return "Float", "float", is_foreign_key
            case "boolean":
                return "Boolean", "bool", is_foreign_key
            case _:
                return "String(255)", "str", is_foreign_key

    def _to_snake_case(self, text: str) -> str:
        """Convert text to snake_case."""
        import re

        # Insert underscore before uppercase letters.
        # Only split when the preceding character is a letter, so digits stay
        # attached to their adjacent token (e.g. Deploy2Dev -> deploy2dev,
        # not deploy2_dev).
        s1 = re.sub("([a-zA-Z])([A-Z][a-z]+)", r"\1_\2", text)
        # Insert underscore before uppercase letters that follow a lowercase
        # letter. Digits are intentionally excluded for the same reason.
        s2 = re.sub("([a-z])([A-Z])", r"\1_\2", s1)
        return s2.lower()

    def _to_pascal_case(self, text: str) -> str:
        """Convert snake_case to PascalCase."""
        return "".join(word.capitalize() for word in text.split("_"))

    def _get_model_template(self) -> Template:
        """Get Jinja2 template for SQLAlchemy model.

        Returns:
            Jinja2 Template instance

        """
        template_str = '''"""
Auto-generated by library_ai_sqlalchemy_model_generator. Do not edit manually.

Generated from schema: {{ schema_name }}
Generator: Ailevate SQLAlchemy Model Generator
"""

{% if has_enums %}from enum import Enum

{% endif %}{% if has_date %}from datetime import date

{% endif %}{% if has_jsonb %}from typing import Any

{% endif %}from sqlalchemy import (
    Boolean,{% if has_date %}
    Date,{% endif %}
    DateTime,
    Float,
    Integer,
    String,
    Text,
{% if has_relationships %}    ForeignKey,
{% endif %}{% if has_enums %}    Enum as SQLEnum,
{% endif %}{% if has_server_default %}    text,
{% endif %})
from sqlalchemy.dialects.postgresql import (
    UUID,{% if has_postgresql_enums %}
    ENUM as PostgreSQLEnum,{% endif %}{% if has_jsonb %}
    JSONB,{% endif %}
)
from sqlalchemy.orm import (
    Mapped,
    mapped_column,
{% if has_relationships %}    relationship,
{% endif %})

from .base import BaseModel{% if needs_timestamp %}, TimestampMixin{% endif %}

{% if has_enums %}
# Enum Definitions

{% for enum_code in enums %}{{ enum_code }}

{% endfor %}{% endif %}
class {{ class_name }}(BaseModel{% if needs_timestamp %}, TimestampMixin{% endif %}):
    """{{ description }}"""

    __tablename__ = "{{ table_name }}"

{% for field in fields %}
    {{ field.name }}: Mapped[
        {{ field.python_type }}{% if field.nullable %} | None{% endif %}
    ] = mapped_column(
        {{ field.sa_type }},
{% if field.foreign_key_meta %}        ForeignKey(
            "{{ field.foreign_key_meta.table }}.{{ field.foreign_key_meta.column }}",
            ondelete="{{ field.foreign_key_meta.onDelete }}"
        ),
{% endif %}{% if field.is_primary_key %}        primary_key=True,
{% endif %}{% if field.unique %}        unique=True,
{% endif %}{% if field.server_default %}        server_default=text(
            {{ field.server_default | tojson }}
        ),
{% endif %}{% if not field.nullable %}        nullable=False,
{% endif %}    )
{% endfor %}
'''
        return Template(template_str)

    def _generate_enum_class(self, enum_name: str, enum_values: list[str]) -> str:
        """Generate Python enum class definition.

        Args:
            enum_name: Name of the enum class
            enum_values: List of enum values

        Returns:
            Python enum class code

        """
        lines = []
        lines.append(f"class {enum_name}(str, Enum):\n")
        lines.append(f'    """Enum for {enum_name}."""\n\n')
        for value in enum_values:
            # Use the exact value as the member name (preserving case)
            # Replace spaces and hyphens with underscores for valid Python identifiers
            const_name = value.replace("-", "_").replace(" ", "_")
            lines.append(f'    {const_name} = "{value}"\n')
        return "".join(lines)

    def _generate_model_class(
        self,
        class_name: str,
        table_name: str,
        description: str,
        fields: list[dict[str, Any]],
        needs_timestamp: bool,
    ) -> str:
        """Generate a single model class code.

        Args:
            class_name: Name of the model class
            table_name: Database table name
            description: Model description
            fields: List of field definitions
            needs_timestamp: Whether to include TimestampMixin

        Returns:
            Model class code

        """
        lines = []
        
        base_classes = "BaseModel"
        if needs_timestamp:
            base_classes += ", TimestampMixin"

        lines.append(f'\nclass {class_name}({base_classes}):\n')
        
        # Add docstring (ruff ignores E501 for docstrings, so don't wrap)
        lines.append(f'    """{description}"""\n\n')
        
        lines.append(f'    __tablename__ = "{table_name}"\n\n')

        for field in fields:
            nullable_suffix = " | None" if field["nullable"] else ""
            python_type = field["python_type"]
            lines.append(
                f'    {field["name"]}: '
                f'Mapped[{python_type}{nullable_suffix}] = '
                f'mapped_column(\n'
            )
            lines.append(f'        {field["sa_type"]}')
            
            # Add ForeignKey if metadata exists
            if field.get("foreign_key_meta"):
                fk_meta = field["foreign_key_meta"]
                lines.append(
                    f', ForeignKey("{fk_meta["table"]}.{fk_meta["column"]}", '
                    f'ondelete="{fk_meta["onDelete"]}")'
                )
            
            # Add primary_key if this is marked as primary key
            if field.get("is_primary_key"):
                lines.append(", primary_key=True")
            
            if field["unique"]:
                lines.append(", unique=True")
            if field.get("server_default"):
                server_default_literal = repr(field["server_default"])
                lines.append(
                    f", server_default={server_default_literal}"
                )
            if not field["nullable"]:
                lines.append(", nullable=False")
            lines.append("\n    )\n")

        return "".join(lines)

    def _generate_consolidated_file(
        self,
        all_imports: set[str],
        all_enums: list[str],
        all_models: list[str],
        schema_files: list[Path],
        has_datetime: bool = False,
        has_timestamp_mixin: bool = False,
        has_foreign_key: bool = False,
        has_postgresql_enums: bool = False,
        has_jsonb: bool = False,
        has_server_default: bool = False,
    ) -> str:
        """Generate the complete consolidated models file.

        Args:
            all_imports: Set of required SQLAlchemy types to import
            all_enums: List of enum class definitions
            all_models: List of model class definitions
            schema_files: List of schema files processed
            has_datetime: Whether datetime type is used
            has_timestamp_mixin: Whether any model uses TimestampMixin
            has_foreign_key: Whether any field has a foreign key
            has_postgresql_enums: Whether any field uses PostgreSQL ENUM types
            has_jsonb: Whether any field uses PostgreSQL JSONB type
            has_server_default: Whether any field uses a server-side default

        Returns:
            Complete Python module code

        """
        lines = []
        
        # Module docstring and header
        lines.append('"""Auto-generated SQLAlchemy models. Do not edit manually.\n\n')
        lines.append("Generated by library_ai_sqlalchemy_model_generator\n")
        lines.append(f"Source schemas: {len(schema_files)} files\n")
        lines.append('"""\n')
        lines.append("# ruff: noqa: E501\n\n")  # Ignore line length for docstrings

        # Standard library imports - alphabetical order
        if has_datetime:
            lines.append("from datetime import date, datetime\n")
        lines.append("from enum import Enum\n")
        if has_jsonb:
            lines.append("from typing import Any\n")
        lines.append("\n")

        # Third-party imports (SQLAlchemy)
        sa_imports = sorted(all_imports)
        # Remove Enum from sa_imports if present (will be added separately with alias)
        has_enum = "Enum" in sa_imports
        if has_enum:
            sa_imports = [imp for imp in sa_imports if imp != "Enum"]
        
        # Add ForeignKey if needed
        if has_foreign_key and "ForeignKey" not in sa_imports:
            sa_imports.append("ForeignKey")

        # Add text() for server_default expressions
        if has_server_default and "text" not in sa_imports:
            sa_imports.append("text")
        
        if sa_imports:
            lines.append(f"from sqlalchemy import {', '.join(sorted(sa_imports))}\n")
        if has_enum:
            lines.append("from sqlalchemy import Enum as SQLEnum\n")
        
        # PostgreSQL-specific imports
        pg_imports = ["UUID"]
        if has_postgresql_enums:
            pg_imports.append("ENUM as PostgreSQLEnum")
        if has_jsonb:
            pg_imports.append("JSONB")
        pg_import_str = ", ".join(sorted(pg_imports))
        lines.append(f"from sqlalchemy.dialects.postgresql import {pg_import_str}\n")
        lines.append("from sqlalchemy.orm import Mapped, mapped_column\n")
        lines.append("\n")

        # Local/app imports
        if has_timestamp_mixin:
            lines.append("from app.models.base import BaseModel, TimestampMixin\n")
        else:
            lines.append("from app.models.base import BaseModel\n")

        # Enum definitions
        if all_enums:
            lines.append("\n# Enum Definitions\n\n")
            lines.append("\n".join(all_enums))
            lines.append("\n")

        # Model definitions
        lines.append("\n# Model Definitions\n")
        lines.append("\n".join(all_models))

        return "".join(lines)
