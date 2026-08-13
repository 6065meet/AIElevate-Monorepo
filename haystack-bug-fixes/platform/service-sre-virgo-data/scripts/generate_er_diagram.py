"""Generate Mermaid ER diagram from SQLAlchemy models.

This script analyzes the SQLAlchemy models to generate a Mermaid erDiagram 
that visualizes the database schema, including tables, columns, types, and 
relationships (foreign keys extracted directly from model column definitions).
"""

import importlib.util
import sys
from pathlib import Path
from typing import Any


def load_models_module(models_path: Path) -> Any:
    """Dynamically load the models.py module.

    Args:
        models_path: Path to the models.py file.

    Returns:
        The loaded module.

    """
    spec = importlib.util.spec_from_file_location("models", models_path)
    if spec is None or spec.loader is None:
        raise ImportError(f"Could not load module from {models_path}")

    module = importlib.util.module_from_spec(spec)
    sys.modules["models"] = module
    spec.loader.exec_module(module)
    return module


def extract_relationships(models_module: Any) -> dict[str, list[tuple[str, str]]]:
    """Extract foreign key relationships from SQLAlchemy models.

    Args:
        models_module: The loaded models module.

    Returns:
        Dictionary mapping table names to list of (column, referenced_table) tuples.

    """
    relationships: dict[str, list[tuple[str, str]]] = {}

    # Get all model classes
    for name in dir(models_module):
        obj = getattr(models_module, name)
        if not (
            isinstance(obj, type)
            and hasattr(obj, "__tablename__")
            and not name.startswith("_")
            and name not in ["BaseModel", "Enum", "TimestampMixin"]
        ):
            continue

        table_name = obj.__tablename__
        if table_name not in relationships:
            relationships[table_name] = []

        # Inspect columns from __annotations__
        if not hasattr(obj, "__annotations__"):
            continue

        for field_name, _field_type in obj.__annotations__.items():
            if field_name.startswith("_") or field_name == "id":
                continue

            # Get the mapped_column for this field
            if not hasattr(obj, field_name):
                continue

            column_attr = getattr(obj, field_name)
            
            # Check if it has a property that contains column information
            if hasattr(column_attr, "property") and hasattr(
                column_attr.property, "columns"
            ):
                for column in column_attr.property.columns:
                    # Check for foreign keys
                    if column.foreign_keys:
                        for fk in column.foreign_keys:
                            # Extract referenced table from foreign key
                            # fk.target_fullname is like "table_name.column_name"
                            referenced_table = fk.target_fullname.split(".")[0]
                            relationships[table_name].append(
                                (field_name, referenced_table)
                            )
                            break  # Only need the first foreign key

    return relationships


def get_cardinality(
    column_name: str, referenced_table: str, source_table: str
) -> str:
    """Determine the relationship cardinality for Mermaid syntax.

    Args:
        column_name: The foreign key column name.
        referenced_table: The table being referenced.
        source_table: The table containing the foreign key.

    Returns:
        Mermaid cardinality notation.

    """
    # Use standard many-to-one relationships for foreign keys
    return "||--o{"  # One to zero-or-many


def generate_mermaid_er_diagram(models_path: Path) -> str:
    """Generate a Mermaid ER diagram from SQLAlchemy models.

    Args:
        models_path: Path to the models.py file.

    Returns:
        Mermaid diagram as a string.

    """
    # Load models
    try:
        models_module = load_models_module(models_path)
    except ImportError as e:
        print(f"Error loading models: {e}")
        print("Please run 'poetry run generate-sqlalchemy-models' first.")
        return ""

    # Extract relationships from models
    relationships = extract_relationships(models_module)

    # Start building the diagram
    lines = ["erDiagram"]

    # Get all model classes
    model_classes = []
    for name in dir(models_module):
        obj = getattr(models_module, name)
        if (
            isinstance(obj, type)
            and hasattr(obj, "__tablename__")
            and not name.startswith("_")
            and name not in ["BaseModel", "Enum"]
        ):
            model_classes.append(obj)

    # Sort models by table name for consistent output
    model_classes.sort(key=lambda x: x.__tablename__)

    # Generate table definitions
    for model_cls in model_classes:
        table_name = model_cls.__tablename__

        # Add table with columns
        lines.append(f"\n    {table_name} {{")

        # Always add id as primary key first (from BaseModel)
        lines.append("        UUID id PK")

        # Add columns from __annotations__
        if hasattr(model_cls, "__annotations__"):
            for field_name, field_type in model_cls.__annotations__.items():
                if field_name.startswith("_") or field_name == "id":
                    continue

                # Parse type annotation to get SQL type
                type_str = str(field_type)

                # Simplify type representation for diagram
                if "UUID" in type_str:
                    sql_type = "UUID"
                elif "datetime" in type_str:
                    sql_type = "TIMESTAMP"
                elif "int" in type_str:
                    sql_type = "INTEGER"
                elif "str" in type_str:
                    sql_type = "VARCHAR"
                elif "Enum" in type_str:
                    sql_type = "ENUM"
                else:
                    sql_type = "VARCHAR"

                # All other fields are regular columns
                lines.append(f"        {sql_type} {field_name}")

        lines.append("    }")

    # Add relationships
    lines.append("\n    %% Relationships")
    for source_table, fks in relationships.items():
        for column, referenced_table in fks:
            cardinality = get_cardinality(column, referenced_table, source_table)
            lines.append(
                f"    {referenced_table} {cardinality} {source_table} : {column}"
            )

    return "\n".join(lines)


def main() -> int:
    """Generate and save the ER diagram.

    Returns:
        0 on success, 1 on failure.

    """
    try:
        # Determine paths
        service_root = Path.cwd()
        models_path = service_root / "app" / "models" / "models.py"
        output_path = service_root / "docs" / "er-diagram.mmd"

        # Check if models exist
        if not models_path.exists():
            print("Error: SQLAlchemy models not found.")
            print("Please run 'poetry run generate-sqlalchemy-models' first.")
            return 1

        # Generate diagram
        print("Analyzing SQLAlchemy models...")
        diagram = generate_mermaid_er_diagram(models_path)

        if not diagram:
            return 1

        # Ensure docs directory exists
        output_path.parent.mkdir(parents=True, exist_ok=True)

        # Write diagram
        output_path.write_text(diagram, encoding="utf-8")

        print(f"Success! ER diagram generated: {output_path}")
        print("\nView the diagram:")
        print("  - In VS Code: Install 'Markdown Preview Mermaid Support' extension")
        print("  - Online: https://mermaid.live/")
        print("\nTo include in documentation, use:")
        print("  ```mermaid")
        print(f"  {diagram.split(chr(10))[0]}")
        print("  ...diagram content...")
        print("  ```")

        return 0

    except Exception as e:
        print(f"Error generating ER diagram: {e}")
        import traceback

        traceback.print_exc()
        return 1


if __name__ == "__main__":
    sys.exit(main())
