"""Script to generate SQLAlchemy models from JSON schemas.

This script generates SQLAlchemy models for the library itself, making them available
for import in the generated_models directory.
"""

import sys
from pathlib import Path
from typing import NamedTuple

from library_ai_sqlalchemy_model_generator import SQLAlchemyModelGenerator


class ModelConfig(NamedTuple):
    """Configuration for a model to be generated."""

    schema_file: str  # Path relative to library-schemas-common
    output_file: str  # Path relative to generated_models/


# List of models to be auto-generated for the library
# Add schema paths here as needed for different domains
MODELS_TO_GENERATE: list[ModelConfig] = [
    # Virgo models (internal platform management)
    ModelConfig(
        schema_file="virgo/customer_contact.json",
        output_file="customer_contact.py",
    ),
    ModelConfig(
        schema_file="virgo/customer_enterprise.json",
        output_file="customer_enterprise.py",
    ),
    ModelConfig(schema_file="virgo/role.json", output_file="role.py"),
    ModelConfig(schema_file="virgo/team.json", output_file="team.py"),
    ModelConfig(schema_file="virgo/tenant.json", output_file="tenant.py"),
    ModelConfig(
        schema_file="virgo/architecture.json",
        output_file="architecture.py",
    ),
    ModelConfig(
        schema_file="virgo/tenant_hosting_region.json",
        output_file="tenant_hosting_region.py",
    ),
    ModelConfig(
        schema_file="virgo/tenant_sku.json",
        output_file="tenant_sku.py",
    ),
    ModelConfig(
        schema_file="virgo/tenant_deployment_wave.json",
        output_file="tenant_deployment_wave.py",
    ),
    ModelConfig(
        schema_file="virgo/networking_rule.json",
        output_file="networking_rule.py",
    ),
    ModelConfig(
        schema_file="virgo/tenant_product.json",
        output_file="tenant_product.py",
    ),
    ModelConfig(
        schema_file="virgo/tenant_product_license.json",
        output_file="tenant_product_license.py",
    ),
    ModelConfig(
        schema_file="virgo/team_has_role.json",
        output_file="team_has_role.py",
    ),
    ModelConfig(
        schema_file="virgo/team_has_user.json",
        output_file="team_has_user.py",
    ),
    ModelConfig(
        schema_file="virgo/tenant_has_team_assignment.json",
        output_file="tenant_has_team_assignment.py",
    ),
    ModelConfig(schema_file="virgo/user.json", output_file="user.py"),
    ModelConfig(
        schema_file="virgo/btg_requests.json",
        output_file="btg_request.py",
    ),
    ModelConfig(
        schema_file="virgo/btg_audit_log.json",
        output_file="btg_audit_log.py",
    ),
    ModelConfig(
        schema_file="virgo/btg_service.json",
        output_file="btg_service.py",
    ),
    ModelConfig(
        schema_file="virgo/btg_kubectl_command.json",
        output_file="btg_kubectl_command.py",
    ),
    ModelConfig(
        schema_file="virgo/deploy2dev_deployment_group.json",
        output_file="deploy2dev_deployment_group.py",
    ),
    ModelConfig(
        schema_file="virgo/deploy2dev_deployment.json",
        output_file="deploy2dev_deployment.py",
    ),
    # Add more models here as needed when schemas become available:
    # ModelConfig(schema_file="claims/claim.json", output_file="claim.py"),
    # ModelConfig(
    #     schema_file="workflows/workflow.json",
    #     output_file="workflow.py"
    # ),
]


def main() -> int:
    """Generate SQLAlchemy models from JSON schemas.

    Returns:
        0 on success, 1 on failure.

    """
    try:
        # Setup paths
        script_dir = Path(__file__).parent
        library_root = script_dir.parent
        platform_root = library_root.parent.parent
        schemas_root = platform_root / "library-schemas-common"
        # Put sqlalchemy_generated_models at the library root level
        models_dir = library_root / "sqlalchemy_generated_models"

        if not schemas_root.exists():
            print(
                f"❌ Error: Schema directory not found: {schemas_root}\n"
                "   Expected library-schemas-common in platform."
            )
            return 1

        # Create models directory if it doesn't exist
        models_dir.mkdir(exist_ok=True)

        # Create base.py with SQLAlchemy Base class
        base_file = models_dir / "base.py"
        base_content = '''"""SQLAlchemy declarative base for generated models."""

import uuid
from datetime import datetime, timezone
from sqlalchemy import DateTime, UUID
from sqlalchemy.orm import declarative_base, Mapped, mapped_column

Base = declarative_base()


class BaseModel(Base):
    """Base model with common fields for all entities."""

    __abstract__ = True

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )


class TimestampMixin:
    """Mixin for created_at and updated_at timestamp fields."""

    __abstract__ = True

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )
'''
        base_file.write_text(base_content, encoding="utf-8")

        # Create generator instance
        generator = SQLAlchemyModelGenerator()

        print(
            f"🔄 Generating {len(MODELS_TO_GENERATE)} "
            "SQLAlchemy model(s) for library..."
        )
        print(f"📁 Schemas source: {schemas_root}")
        print(f"📁 Output directory: {models_dir}")

        # Generate each configured model
        generated_models = []
        for config in MODELS_TO_GENERATE:
            schema_path = schemas_root / config.schema_file
            output_path = models_dir / config.output_file

            if not schema_path.exists():
                print(
                    f"❌ Error: Schema file not found: {schema_path}",
                    file=sys.stderr,
                )
                continue

            try:
                print(f"  🔧 Generating {config.output_file} from {config.schema_file}")
                generator.generate_from_schema(
                    schema_path=schema_path,
                    output_path=output_path,
                )
                print(f"  ✅ Successfully generated {config.output_file}")
                generated_models.append(config)

            except Exception as e:
                print(f"❌ Error generating {config.output_file}: {e}", file=sys.stderr)
                continue

        # Post-process files to fix imports for library context
        _fix_library_imports(models_dir)

        # Generate __init__.py for easy imports
        _generate_models_init(models_dir)

        if generated_models:
            print(f"🎉 Successfully generated {len(generated_models)} model(s)!")
            return 0
        else:
            print("⚠️ No models were generated successfully.")
            return 1

    except Exception as e:
        print(f"\n❌ Error generating models: {e}")
        import traceback

        traceback.print_exc()
        return 1


def _fix_library_imports(models_dir: Path) -> None:
    """Fix imports in generated models - use library Base and add datetime.

    Generated models in the library use the library's own Base class.

    Args:
        models_dir: Directory containing the generated model files

    """
    # Find all Python files (excluding __init__.py and base.py)
    model_files = [
        f
        for f in models_dir.glob("*.py")
        if f.name not in ("__init__.py", "base.py")
    ]

    for model_file in model_files:
        content = model_file.read_text(encoding="utf-8")
        
        # Replace service-specific import with library import
        updated_content = content.replace(
            "from app.models.base import BaseModel\n",
            "from .base import BaseModel\n"
        ).replace(
            "from app.models.base import BaseModel, TimestampMixin\n",
            "from .base import BaseModel\n"
        )
        
        # Add datetime import if datetime type is used
        if "datetime |" in updated_content or ": datetime" in updated_content:
            # Add after the enum import if present, otherwise before sqlalchemy imports
            if "from enum import Enum" in updated_content:
                updated_content = updated_content.replace(
                    "from enum import Enum\n",
                    "from datetime import datetime\nfrom enum import Enum\n"
                )
            else:
                # Add before sqlalchemy imports
                lines = updated_content.split("\n")
                insert_idx = 0
                for i, line in enumerate(lines):
                    if line.startswith("from sqlalchemy"):
                        insert_idx = i
                        break
                if insert_idx > 0:
                    lines.insert(insert_idx, "from datetime import datetime\n")
                    updated_content = "\n".join(lines)
        
        model_file.write_text(updated_content, encoding="utf-8")
    
    print(f"🔧 Fixed imports in {len(model_files)} model file(s)")


def _generate_models_init(models_dir: Path) -> None:
    """Generate __init__.py file for the generated models.

    Args:
        models_dir: Directory containing the generated model files

    """
    # Find all Python files (excluding __init__.py and base.py)
    model_files = [
        f 
        for f in models_dir.glob("*.py") 
        if f.name not in ("__init__.py", "base.py")
    ]

    if not model_files:
        print("⚠️ No model files found to import")
        return

    # Extract class names from files
    imports = []
    for model_file in sorted(model_files):
        # Read the file to find class definitions that inherit from Base or BaseModel
        content = model_file.read_text(encoding="utf-8")
        for line in content.split("\n"):
            # Look for model classes that inherit from Base or BaseModel (not Enums)
            # Support both single and multiple inheritance (e.g., with TimestampMixin)
            if line.startswith("class ") and (
                "(Base)" in line or "(BaseModel" in line
            ):
                class_name = line.split("class ")[1].split("(")[0].strip()
                module_name = model_file.stem
                imports.append((module_name, class_name))
                break  # Only get the model class per file

    # Generate __init__.py content
    init_content = '"""Auto-generated models from JSON schemas."""\n\n'
    
    # Add imports
    for module_name, class_name in sorted(imports):
        init_content += f"from .{module_name} import {class_name}\n"

    # Add __all__
    init_content += "\n__all__ = [\n"
    for _, class_name in sorted(imports):
        init_content += f'    "{class_name}",\n'
    init_content += "]\n"

    # Write __init__.py
    init_file = models_dir / "__init__.py"
    init_file.write_text(init_content, encoding="utf-8")
    print(f"📝 Generated {init_file} with {len(imports)} model(s)")


if __name__ == "__main__":
    sys.exit(main())

