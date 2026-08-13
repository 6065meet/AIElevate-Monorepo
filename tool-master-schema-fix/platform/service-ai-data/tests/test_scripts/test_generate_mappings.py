"""Tests for Elasticsearch mapping generation helpers."""

from scripts.generate_mappings import _apply_connections_config_compatibility_override


def test_connections_config_mapping_preserves_typed_compatibility_fields():
    """Connection config mapping should keep existing queryable subfields stable."""
    mapping = {
        "mappings": {
            "properties": {
                "config": {
                    "properties": {},
                    "dynamic": True,
                }
            }
        }
    }

    result = _apply_connections_config_compatibility_override(mapping)

    config = result["mappings"]["properties"]["config"]
    assert config["dynamic"] is True
    # Existing live-index fields must keep their current ES types (and meta) so
    # regenerating the mapping stays purely additive: port is `long`, and the
    # SQL/SMB string fields carry a `meta.default`.
    assert config["properties"]["host"] == {
        "type": "keyword",
        "meta": {"default": ""},
    }
    assert config["properties"]["port"] == {"type": "long"}
    assert config["properties"]["user"] == {
        "type": "keyword",
        "meta": {"default": ""},
    }
    assert config["properties"]["database"] == {
        "type": "keyword",
        "meta": {"default": ""},
    }
    assert config["properties"]["url"] == {"type": "keyword"}
    assert config["properties"]["auth"]["properties"]["client_secret"] == {
        "type": "keyword"
    }
    # JSON-schema integer fields map to ES `long` (matches the generator's
    # convention and the existing indices), so they never imply a type change.
    assert config["properties"]["request_timeout"] == {"type": "long"}
    assert config["properties"]["test"]["properties"]["expected_statuses"] == {
        "type": "long"
    }
