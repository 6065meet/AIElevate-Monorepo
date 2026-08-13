#!/usr/bin/env python3
"""Script to generate Pydantic models from JSON schemas.

This script generates Pydantic models for the library itself, making them available
for import:

from library_ai_pydantic_model_generator.generated_models import (
    Claim,
    Encounter,
    # ... other models
)
"""

import sys
from pathlib import Path
from typing import NamedTuple

from library_ai_pydantic_model_generator import PydanticModelGenerator
from library_ai_pydantic_model_generator.batch_generator import _generate_models_init


class ModelConfig(NamedTuple):
    """Configuration for a model to be generated."""

    schema_file: str  # Path relative to library-schemas-common
    output_file: str  # Path relative to generated_models/
    class_name: str  # Desired class name for the main model


# List of models to be auto-generated for the library
MODELS_TO_GENERATE: list[ModelConfig] = [
    ModelConfig(
        schema_file="claims/claim.json", output_file="claims.py", class_name="Claim"
    ),
    ModelConfig(
        schema_file="claim_log_events/claim_log_event.json", 
        output_file="claim_log_event.py", 
        class_name="ClaimLogEvent"
    ),
    # Add more models here as needed when schemas become available:
    # ModelConfig(
    #     schema_file="workflows/workflow.json",
    #     output_file="workflows.py",
    #     class_name="Workflow"
    # ),
]


def main() -> None:
    """Generate all configured Pydantic models for the library."""
    # Setup paths
    script_dir = Path(__file__).parent
    library_root = script_dir.parent
    platform_root = library_root.parent.parent
    schemas_root = platform_root / "library-schemas-common"
    # Put generated_models at the library root level
    models_dir = library_root / "generated_models"

    # Create models directory if it doesn't exist
    models_dir.mkdir(exist_ok=True)

    # Initialize generator
    generator = PydanticModelGenerator()

    print(f"🔄 Generating {len(MODELS_TO_GENERATE)} model(s) for library...")
    print(f"📁 Schemas source: {schemas_root}")
    print(f"📁 Output directory: {models_dir}")

    # Generate each configured model
    generated_models = []
    for config in MODELS_TO_GENERATE:
        schema_path = schemas_root / config.schema_file
        output_path = models_dir / config.output_file

        if not schema_path.exists():
            print(f"❌ Error: Schema file not found: {schema_path}", file=sys.stderr)
            continue

        try:
            print(f"  🔧 Generating {config.output_file} from {config.schema_file}")
            generator.generate_from_schema(
                schema_path=schema_path,
                output_path=output_path,
                class_name=config.class_name,
            )
            print(f"  ✅ Successfully generated {config.output_file}")
            generated_models.append(config)

        except Exception as e:
            print(f"❌ Error generating {config.output_file}: {e}", file=sys.stderr)
            continue

    # Generate __init__.py for the generated models using batch_generator
    _generate_models_init(models_dir)

    if generated_models:
        print(f"🎉 Successfully generated {len(generated_models)} model(s)!")
    else:
        print("⚠️ No models were generated successfully.")
        sys.exit(1)


if __name__ == "__main__":
    main()
