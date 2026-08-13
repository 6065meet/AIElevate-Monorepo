"""Elasticsearch mapping generator from JSON schemas using jsonschematomappings."""

from .generator import EsMappingGenerator, generate_mapping
from .policy import (
    create_mapping_config,
    get_default_base_document_mapping,
    get_field_overrides,
)

__all__ = [
    "EsMappingGenerator",
    "generate_mapping",
    "get_default_base_document_mapping",
    "get_field_overrides",
    "create_mapping_config",
]

__version__ = "0.1.0"
