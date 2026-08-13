#!/usr/bin/env python3
"""Generate Elasticsearch mappings from JSON schemas using jsonschematomappings."""

import json
import sys
from pathlib import Path

from library_ai_logging import setup_logging

from .generator import generate_mapping
from .policy import get_default_base_document_mapping

# Configure logging
logger = setup_logging("library-ai-es-mapping-generator")


def pluralize_entity_name(entity_name: str) -> str:
    """Convert singular entity name to plural for mapping filename.

    Args:
        entity_name: Singular entity name (e.g., "claim")

    Returns:
        Pluralized entity name (e.g., "claims")

    """
    # Handle common English pluralization rules
    if (
        entity_name.endswith("y")
        and len(entity_name) > 1
        and entity_name[-2] not in "aeiou"
    ):
        # baby -> babies, city -> cities
        return entity_name[:-1] + "ies"
    elif entity_name.endswith(("s", "sh", "ch", "x", "z")):
        # class -> classes, box -> boxes
        return entity_name + "es"
    elif entity_name.endswith("f"):
        # leaf -> leaves
        return entity_name[:-1] + "ves"
    elif entity_name.endswith("fe"):
        # life -> lives
        return entity_name[:-2] + "ves"
    else:
        # Most common case: just add 's'
        # claim -> claims, user -> users
        return entity_name + "s"


def generate_mapping_for_schema(schema_path: Path, output_path: Path) -> bool:
    """Generate mapping for a single schema file.

    Args:
        schema_path: Path to JSON schema file
        output_path: Path to write the mapping

    Returns:
        True if successful, False otherwise

    """
    try:
        logger.info(f"Generating mapping for {schema_path}")

        # Generate mapping using jsonschematomappings
        mapping = generate_mapping(
            schema_path, base_document_mapping=get_default_base_document_mapping()
        )

        # Write to output file
        with open(output_path, "w", encoding="utf-8") as f:
            json.dump(mapping, f, indent=2)

        logger.info(f"Generated mapping: {output_path}")
        return True

    except Exception as e:
        logger.error(f"Failed to generate mapping for {schema_path}: {e}")
        return False


def discover_schemas(schema_dir: Path, recursive: bool = False) -> dict[str, Path]:
    """Discover all JSON schema files.

    Args:
        schema_dir: Directory to search for schemas
        recursive: Whether to search recursively in subdirectories

    Returns:
        Dictionary mapping entity names to schema file paths

    """
    schemas = {}

    if not schema_dir.exists():
        logger.warning(f"Schema directory not found: {schema_dir}")
        return schemas

    # Look for schema files
    if recursive:
        schema_files = list(schema_dir.rglob("*.json"))
    else:
        # Look in root directory and immediate subdirectories only
        schema_files = list(schema_dir.glob("*.json"))
        for subdir in schema_dir.iterdir():
            if subdir.is_dir():
                schema_files.extend(subdir.glob("*.json"))

    for schema_file in schema_files:
        # Extract entity name from file path
        # For example: library-schemas-common/claims/claim.json -> claim
        relative_path = schema_file.relative_to(schema_dir)
        schema_name = relative_path.stem  # e.g., "claim"
        schemas[schema_name] = schema_file

    return schemas


def resolve_paths(
    target_service_dir: Path | None = None,
    schema_dir: Path | None = None,
    mappings_subdir: str = "app/resources/mappings",
) -> tuple[Path, Path]:
    """Resolve schema and output directories based on context.

    Args:
        target_service_dir: Optional target service directory for output
        schema_dir: Optional custom schema directory
                   (defaults to library-schemas-common)
        mappings_subdir: Subdirectory path for mappings
                        (defaults to app/resources/mappings)

    Returns:
        Tuple of (schema_dir, mappings_dir)

    """
    # Current script location
    script_dir = Path(__file__).parent
    library_root = script_dir.parent
    platform_root = library_root.parent.parent

    # Schema directory - allow override or default to library-schemas-common
    if schema_dir is None:
        resolved_schema_dir = platform_root / "library-schemas-common"
    else:
        resolved_schema_dir = schema_dir

    # Determine output directory
    if target_service_dir:
        mappings_dir = target_service_dir / mappings_subdir
    else:
        # Default to service-ai-data if no target specified
        mappings_dir = platform_root / "service-ai-data" / mappings_subdir

    return resolved_schema_dir, mappings_dir


def main(
    target_service_dir: str | None = None,
    schema_dir: str | None = None,
    mappings_subdir: str = "app/resources/mappings",
    pluralize_filenames: bool = True,
):
    """Generate Elasticsearch mappings from JSON schemas.

    Args:
        target_service_dir: Optional path to target service directory
        schema_dir: Optional path to schema directory
                   (defaults to library-schemas-common)
        mappings_subdir: Subdirectory path for mappings
                        (defaults to app/resources/mappings)
        pluralize_filenames: Whether to pluralize entity names for output filenames
                           (defaults to True for backward compatibility)

    """
    logger.info("Starting Elasticsearch mapping generation")

    # Resolve paths
    target_path = Path(target_service_dir) if target_service_dir else None
    schema_path = Path(schema_dir) if schema_dir else None
    resolved_schema_dir, mappings_dir = resolve_paths(
        target_path, schema_path, mappings_subdir
    )

    logger.info(f"Schema directory: {resolved_schema_dir}")
    logger.info(f"Output directory: {mappings_dir}")

    # Ensure output directory exists
    mappings_dir.mkdir(parents=True, exist_ok=True)

    # Discover schema files
    schemas = discover_schemas(resolved_schema_dir)

    if not schemas:
        logger.warning("No schema files found!")
        return

    logger.info(f"Found {len(schemas)} schema files")

    # Generate mappings
    success_count = 0
    for entity_name, schema_path in schemas.items():
        # Determine output filename based on pluralize_filenames setting
        if pluralize_filenames:
            # Convert singular entity name to plural for mapping filename
            # e.g., "claim" -> "claims"
            output_name = pluralize_entity_name(entity_name)
        else:
            # Keep original entity name
            output_name = entity_name

        output_file = mappings_dir / f"{output_name}.json"

        if generate_mapping_for_schema(schema_path, output_file):
            success_count += 1

    logger.info(f"Successfully generated {success_count}/{len(schemas)} mappings")

    if success_count < len(schemas):
        sys.exit(1)


if __name__ == "__main__":
    # Parse command line argument for target service directory
    target_dir = sys.argv[1] if len(sys.argv) > 1 else None
    main(target_dir)
