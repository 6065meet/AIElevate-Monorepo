#!/usr/bin/env python3
"""Example usage of the ES mapping generator library.

This script demonstrates how to use the library to generate
Elasticsearch mappings from JSON schemas using jsonschematomappings.
"""

import json
from pathlib import Path

from library_ai_es_mapping_generator import (
    EsMappingGenerator,
    create_mapping_config,
    generate_mapping,
    get_default_base_document_mapping,
    get_field_overrides,
)


def main():
    """Demonstrate library usage."""
    # Example 1: Basic usage with convenience function
    schema_path = Path("../../library-schemas-common/claims/claim.json")
    if schema_path.exists():
        print("=== Basic Usage with Convenience Function ===")
        mapping = generate_mapping(schema_path)
        props_count = len(mapping["mappings"]["properties"])
        print(f"Generated mapping with {props_count} properties")
        print("Sample mapping structure:", json.dumps(mapping, indent=2)[:200] + "...")
    else:
        print(f"Schema file not found: {schema_path}")

    # Example 2: Using EsMappingGenerator class directly
    print("\n=== Using EsMappingGenerator Class ===")
    generator = EsMappingGenerator()

    # Simple schema for demonstration
    simple_schema = {
        "type": "object",
        "properties": {
            "id": {"type": "string"},
            "name": {"type": "string"},
            "email": {"type": "string"},
            "created_at": {"type": "string", "format": "date-time"},
            "status": {"type": "string"},
            "description": {"type": "string"},
        },
    }

    mapping = generator.generate_from_schema(simple_schema)
    print("Generated mapping from simple schema:")
    print(json.dumps(mapping, indent=2))

    # Example 3: Custom base document mapping
    print("\n=== Custom Base Document Mapping ===")
    custom_base_mapping = get_default_base_document_mapping()
    custom_base_mapping["dynamic"] = "false"  # Disable dynamic mapping

    generator_with_custom_base = EsMappingGenerator(
        index_name="custom_index", base_document_mapping=custom_base_mapping
    )

    mapping_with_custom_base = generator_with_custom_base.generate_from_schema(
        simple_schema
    )
    print("Generated mapping with custom base configuration:")
    dynamic_setting = mapping_with_custom_base["mappings"].get("dynamic", "not set")
    print(f"Dynamic setting: {dynamic_setting}")

    # Example 4: Show available field overrides
    print("\n=== Available Field Overrides ===")
    field_overrides = get_field_overrides()
    print("Field overrides available:")
    for field_name, mapping_config in list(field_overrides.items())[:5]:  # Show first 5
        print(f"  {field_name}: {mapping_config}")
    print(f"... and {len(field_overrides) - 5} more field overrides")

    # Example 5: Create mapping configuration
    print("\n=== Create Mapping Configuration ===")
    config = create_mapping_config()
    print("Default mapping configuration created")
    print(f"Has field overrides: {'field_overrides' in config}")


if __name__ == "__main__":
    main()
