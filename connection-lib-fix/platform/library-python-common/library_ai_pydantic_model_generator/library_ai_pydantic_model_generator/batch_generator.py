"""Batch generation utilities for creating multiple Pydantic models.

This module provides functions for generating multiple models from schema directories
and managing the generated model structure.
"""

import ast
import sys
from pathlib import Path

import structlog
from library_ai_logging import setup_logging

from .core_generator import PydanticModelGenerator

# Ensure logging is configured
setup_logging("pydantic-model-generator-cli")
log = structlog.get_logger().bind(service="pydantic-model-generator-cli")


def _generate_models_init(output_path: Path) -> None:
    """Generate __init__.py file for the models directory."""
    # Create the __init__.py file path
    init_file = output_path / "__init__.py"

    # Find all generated Python files (excluding __init__.py)
    py_files = [f for f in output_path.glob("*.py") if f.name != "__init__.py"]

    if not py_files:
        log.warning("No Python files found to include in __init__.py")
        # Still create an empty __init__.py to make it a package
        output_path.mkdir(parents=True, exist_ok=True)
        empty_init = (
            '"""Generated Pydantic models package.\n\n'
            'Auto-generated. Do not edit manually.\n"""\n'
        )
        init_file.write_text(empty_init)
        return

    imports = []
    all_classes = []

    for py_file in sorted(py_files):
        module_name = py_file.stem

        # Try to extract class names using AST parsing
        try:
            content = py_file.read_text(encoding="utf-8")
            tree = ast.parse(content)

            classes = []
            for node in ast.walk(tree):
                if isinstance(node, ast.ClassDef):
                    # Check if it's likely a Pydantic model (has BaseModel in bases)
                    for base in node.bases:
                        if (isinstance(base, ast.Name) and base.id == "BaseModel") or (
                            isinstance(base, ast.Attribute) and base.attr == "BaseModel"
                        ):
                            classes.append(node.name)
                            break

            if classes:
                # Explicit import for better IDE support
                class_list = ", ".join(classes)
                imports.append(f"from .{module_name} import {class_list}")
                all_classes.extend(classes)
                log.info(f"Found classes in {module_name}: {classes}")
            else:
                # Fallback to wildcard import
                imports.append(f"from .{module_name} import *")
                log.info(
                    f"No explicit classes found in {module_name}, using wildcard import"
                )

        except Exception as e:
            log.warning(
                f"Could not parse {py_file}, using wildcard import", error=str(e)
            )
            imports.append(f"from .{module_name} import *")

    # Generate the __init__.py content
    init_content = (
        '"""Generated Pydantic models package.\n\n'
        'Auto-generated. Do not edit manually.\n"""\n\n'
    )

    # Add imports with try-except blocks for robustness
    if imports:
        init_content += "# Import all generated models\n"
        for import_line in imports:
            init_content += (
                f"try:\n    {import_line}\n"
                "except ImportError as e:\n    # Model import failed\n    pass\n\n"
            )

    # Add __all__ if we found explicit classes
    if all_classes:
        init_content += "__all__ = [\n"
        for class_name in sorted(set(all_classes)):
            init_content += f'    "{class_name}",\n'
        init_content += "]\n"

    # Write the file
    init_file.write_text(init_content, encoding="utf-8")
    log.info(f"Generated {init_file} with {len(all_classes)} classes")
    print(f"✅ Generated {init_file}")


def generate_models(input_path: Path, output_path: Path) -> None:
    """Generate Pydantic models for the monorepo schemas."""
    # Validate input path exists
    if not input_path.exists():
        print(f"❌ Error: Input path does not exist: {input_path}", file=sys.stderr)
        sys.exit(1)

    # Clean output directory before generation
    if output_path.exists():
        import shutil

        shutil.rmtree(output_path)
        print(f"🧹 Cleaned existing models directory: {output_path}")

    # Ensure output directory exists
    output_path.parent.mkdir(parents=True, exist_ok=True)

    try:
        generator = PydanticModelGenerator()
        generator.generate_from_multiple_schemas(input_path, output_path)

        # Generate the __init__.py file after successful model generation
        _generate_models_init(output_path)

        print(f"✅ Successfully generated Pydantic models at: {output_path}")
    except Exception as e:
        log.error("Failed to generate models", error=str(e))
        print(f"❌ Error: {e}", file=sys.stderr)
        sys.exit(1)
