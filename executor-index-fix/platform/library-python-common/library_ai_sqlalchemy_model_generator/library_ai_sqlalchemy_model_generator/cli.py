"""Command-line interface for SQLAlchemy model generator."""

import argparse
import sys
from pathlib import Path

import structlog

from library_ai_sqlalchemy_model_generator.core_generator import (
    SQLAlchemyModelGenerator,
)

logger = structlog.get_logger(__name__)


def setup_logging(verbose: bool = False) -> None:
    """Configure structured logging.

    Args:
        verbose: Enable verbose logging

    """
    import logging

    level = logging.DEBUG if verbose else logging.INFO
    logging.basicConfig(
        level=level,
        format="%(message)s",
    )


def validate_input_path(path: str) -> Path:
    """Validate input path exists.

    Args:
        path: Input path to validate

    Returns:
        Validated Path object

    Raises:
        FileNotFoundError: If path doesn't exist

    """
    input_path = Path(path)
    if not input_path.exists():
        raise FileNotFoundError(f"Input path does not exist: {path}")
    return input_path


def generate_single_model(
    input_path: Path,
    output_path: Path,
    table_name: str | None = None,
) -> None:
    """Generate SQLAlchemy model from single schema file.

    Args:
        input_path: Path to JSON schema file
        output_path: Path for generated model file
        table_name: Optional table name override

    """
    if not input_path.is_file():
        raise ValueError(f"Input path must be a file: {input_path}")

    generator = SQLAlchemyModelGenerator()
    
    logger.info(
        "Generating model from schema",
        service="sqlalchemy-model-generator",
        schema=str(input_path),
        output=str(output_path),
        table_name=table_name,
    )

    generator.generate_from_schema(
        schema_path=str(input_path),
        output_path=str(output_path),
        table_name=table_name,
    )

    logger.info(
        "Successfully generated model",
        service="sqlalchemy-model-generator",
        output=str(output_path),
    )


def generate_multiple_models(
    input_dir: Path,
    output_dir: Path,
    pattern: str = "*.json",
) -> None:
    """Generate SQLAlchemy models from directory of schemas.

    Args:
        input_dir: Directory containing JSON schema files
        output_dir: Directory for generated model files
        pattern: Glob pattern for schema files (default: *.json)

    """
    if not input_dir.is_dir():
        raise ValueError(f"Input path must be a directory: {input_dir}")

    generator = SQLAlchemyModelGenerator()
    
    logger.info(
        "Generating models from schema directory",
        service="sqlalchemy-model-generator",
        schema_dir=str(input_dir),
        output_dir=str(output_dir),
        pattern=pattern,
    )

    generator.generate_from_multiple_schemas(
        schema_dir=str(input_dir),
        output_dir=str(output_dir),
        pattern=pattern,
    )

    logger.info(
        "Successfully generated models",
        service="sqlalchemy-model-generator",
        output_dir=str(output_dir),
    )


def main() -> None:
    """Run the SQLAlchemy model generator CLI."""
    parser = argparse.ArgumentParser(
        description="Generate SQLAlchemy ORM models from JSON schemas",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  # Generate from single schema
  %(prog)s --input schema.json --output model.py

  # Generate from directory
  %(prog)s --input schemas/ --output models/

  # Generate with custom table name
  %(prog)s --input user.json --output user.py --table-name user

  # Enable verbose logging
  %(prog)s --input schema.json --output model.py --verbose
        """,
    )

    parser.add_argument(
        "-i",
        "--input",
        required=True,
        help="Input JSON schema file or directory",
    )

    parser.add_argument(
        "-o",
        "--output",
        required=True,
        help="Output Python file or directory",
    )

    parser.add_argument(
        "-t",
        "--table-name",
        help="Override table name (only for single file generation)",
    )

    parser.add_argument(
        "-p",
        "--pattern",
        default="*.json",
        help="Glob pattern for schema files (default: *.json)",
    )

    parser.add_argument(
        "-v",
        "--verbose",
        action="store_true",
        help="Enable verbose logging",
    )

    args = parser.parse_args()

    setup_logging(verbose=args.verbose)

    try:
        input_path = validate_input_path(args.input)
        output_path = Path(args.output)

        if input_path.is_file():
            generate_single_model(
                input_path=input_path,
                output_path=output_path,
                table_name=args.table_name,
            )
        else:
            if args.table_name:
                logger.warning(
                    "--table-name ignored for directory generation",
                    service="sqlalchemy-model-generator",
                )
            generate_multiple_models(
                input_dir=input_path,
                output_dir=output_path,
                pattern=args.pattern,
            )

    except Exception as e:
        logger.error(
            "Generation failed",
            service="sqlalchemy-model-generator",
            error=str(e),
            exc_info=args.verbose,
        )
        sys.exit(1)


if __name__ == "__main__":
    main()
