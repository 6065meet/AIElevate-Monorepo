"""Command-line interface for the Pydantic model generator."""

import argparse
import sys
from pathlib import Path

import structlog
from library_ai_logging import setup_logging

from .core_generator import PydanticModelGenerator

# Ensure logging is configured
setup_logging("pydantic-model-generator-cli")
log = structlog.get_logger().bind(service="pydantic-model-generator-cli")


def main() -> None:
    """Generate Pydantic v2 models from JSON schemas.

    This CLI tool generates Pydantic models from JSON schema files using the
    datamodel-code-generator library. It supports both single file and
    directory-based generation.
    """
    parser = argparse.ArgumentParser(
        description="Generate Pydantic v2 models from JSON schemas",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:

    # Generate from single schema file
    python -m library_ai_pydantic_model_generator.cli \\
        --input schema.json --output models.py

    # Generate from directory of schemas
    python -m library_ai_pydantic_model_generator.cli \\
        --input schemas/ --output models/

    # Generate with custom class name
    python -m library_ai_pydantic_model_generator.cli \\
        --input api.yaml --output model.py --class-name ApiModel
        """,
    )

    parser.add_argument(
        "--input",
        dest="input_path",
        required=True,
        type=Path,
        help="Path to the JSON schema file or directory",
    )
    parser.add_argument(
        "--output",
        dest="output_path",
        required=True,
        type=Path,
        help="Path for the generated Python file or directory",
    )
    parser.add_argument(
        "--class-name",
        dest="class_name",
        type=str,
        help="Optional class name for the root model",
    )
    parser.add_argument(
        "--pattern",
        default="*.json",
        help="File pattern for multiple schemas (default: *.json)",
    )
    parser.add_argument(
        "--verbose", "-v", action="store_true", help="Enable verbose logging"
    )

    args = parser.parse_args()

    # Validate input exists
    if not args.input_path.exists():
        print(f"Error: Input path does not exist: {args.input_path}", file=sys.stderr)
        sys.exit(1)

    if args.verbose:
        import logging

        logging.basicConfig(level=logging.DEBUG)

    generator = PydanticModelGenerator()

    try:
        if args.input_path.is_file():
            # Single file generation
            log.info(
                "Generating from single schema file",
                input_path=str(args.input_path),
                output_path=str(args.output_path),
            )
            generator.generate_from_schema(
                args.input_path, args.output_path, args.class_name
            )
        elif args.input_path.is_dir():
            # Directory generation
            log.info(
                "Generating from schema directory",
                input_path=str(args.input_path),
                output_path=str(args.output_path),
                pattern=args.pattern,
            )
            generator.generate_from_multiple_schemas(
                args.input_path, args.output_path, args.pattern
            )
        else:
            # Handle cases where the input path is not a file or directory
            if args.input_path.is_dir() and not args.output_path.is_dir():
                print(
                    "Error: If input is a directory, output must also be a directory.",
                    file=sys.stderr,
                )
            else:
                print(
                    f"Error: Input path is not a valid file or directory: "
                    f"{args.input_path}",
                    file=sys.stderr,
                )
            sys.exit(1)

        print(f"✅ Successfully generated Pydantic models at: {args.output_path}")

    except Exception as e:
        log.error("Failed to generate models", error=str(e))
        print(f"❌ Error: {e}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
