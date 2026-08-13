"""Configuration utilities for Elasticsearch mapping generation."""

from typing import Any


def get_default_base_document_mapping() -> dict[str, Any]:
    """Get default base document mapping configuration.

    Returns:
        Default base document mapping for jsonschematomappings

    """
    return {"_source": {"enabled": True}, "dynamic": "strict"}


def get_field_overrides() -> dict[str, dict[str, Any]]:
    """Get field-specific mapping overrides.

    Returns:
        Dictionary of field names to their specific mappings

    """
    return {
        # Common ID fields
        "id": {"type": "keyword"},
        "uuid": {"type": "keyword"},
        "_id": {"type": "keyword"},
        # Timestamp fields
        "created_at": {"type": "date"},
        "updated_at": {"type": "date"},
        "timestamp": {"type": "date"},
        "date": {"type": "date"},
        # Status and type fields
        "status": {"type": "keyword"},
        "type": {"type": "keyword"},
        "category": {"type": "keyword"},
        # Email and URL fields
        "email": {"type": "keyword"},
        "url": {"type": "keyword"},
        "website": {"type": "keyword"},
        # Name fields with multi-field support
        "name": {
            "type": "text",
            "fields": {"keyword": {"type": "keyword", "ignore_above": 256}},
        },
        "title": {
            "type": "text",
            "fields": {"keyword": {"type": "keyword", "ignore_above": 256}},
        },
        "description": {"type": "text"},
    }


def create_mapping_config(
    field_overrides: dict[str, dict[str, Any]] | None = None,
    base_mapping: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Create mapping configuration for jsonschematomappings.

    Args:
        field_overrides: Optional field-specific mapping overrides
        base_mapping: Optional base document mapping

    Returns:
        Configuration dictionary for jsonschematomappings

    """
    config = {}

    if base_mapping:
        config["base_document_mapping"] = base_mapping
    else:
        config["base_document_mapping"] = get_default_base_document_mapping()

    if field_overrides:
        config["field_overrides"] = field_overrides
    else:
        config["field_overrides"] = get_field_overrides()

    return config
