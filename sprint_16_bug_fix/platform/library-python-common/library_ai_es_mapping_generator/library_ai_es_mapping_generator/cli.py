#!/usr/bin/env python3
"""Command line interface for the ES mapping generator."""

import argparse
import sys

from .generate_mappings import main as generate_main


def main():
    """CLI entry point for mapping generation."""
    parser = argparse.ArgumentParser(
        description="Generate Elasticsearch mappings from JSON schemas"
    )
    parser.add_argument(
        "--target-service-dir",
        help="Target service directory for output (default: service-ai-data)",
        default=None,
    )
    parser.add_argument(
        "--schema-dir",
        help="Schema directory path (default: library-schemas-common)",
        default=None,
    )
    parser.add_argument(
        "--mappings-subdir",
        help="Subdirectory path for mappings (default: app/resources/mappings)",
        default="app/resources/mappings",
    )
    parser.add_argument(
        "--pluralize",
        action="store_true",
        help="Pluralize entity names for output filenames",
        default=False,
    )

    # Support legacy positional argument for backward compatibility
    if len(sys.argv) == 2 and not sys.argv[1].startswith("--"):
        # Legacy mode: single positional argument is target service directory
        target_dir = sys.argv[1]
        # Default to True for backward compatibility
        generate_main(target_service_dir=target_dir, pluralize_filenames=True)
    else:
        # New argument parsing mode
        args = parser.parse_args()
        generate_main(
            target_service_dir=args.target_service_dir,
            schema_dir=args.schema_dir,
            mappings_subdir=args.mappings_subdir,
            pluralize_filenames=args.pluralize,
        )


if __name__ == "__main__":
    main()
