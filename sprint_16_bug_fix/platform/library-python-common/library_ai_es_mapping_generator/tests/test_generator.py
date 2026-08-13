"""Simplified tests for the ES mapping generator with jsonschematomappings."""

import json
import tempfile
from pathlib import Path

import pytest

from library_ai_es_mapping_generator.generator import (
    EsMappingGenerator,
    generate_mapping,
)


class TestEsMappingGeneratorSimple:
    """Simplified test cases for EsMappingGenerator with jsonschematomappings."""

    def test_simple_schema_mapping(self):
        """Test mapping generation for a simple schema."""
        schema = {
            "type": "object",
            "properties": {
                "id": {"type": "string"},
                "name": {"type": "string"},
                "age": {"type": "integer"},
                "active": {"type": "boolean"},
                "score": {"type": "number"},
            },
        }

        generator = EsMappingGenerator()
        mapping = generator.generate_from_schema(schema)

        # Check basic structure
        assert "mappings" in mapping
        assert "properties" in mapping["mappings"]

        properties = mapping["mappings"]["properties"]

        # Check that all fields are present and have types
        assert "id" in properties
        assert "name" in properties
        assert "age" in properties
        assert "active" in properties
        assert "score" in properties

        # Check that each field has a type
        for field_name, field_mapping in properties.items():
            assert "type" in field_mapping, f"Field {field_name} missing type"

    def test_generate_from_file(self):
        """Test mapping generation from a file."""
        schema = {
            "type": "object",
            "properties": {"name": {"type": "string"}, "value": {"type": "integer"}},
        }

        with tempfile.NamedTemporaryFile(mode="w", suffix=".json", delete=False) as f:
            json.dump(schema, f)
            schema_path = f.name

        try:
            generator = EsMappingGenerator()
            mapping = generator.generate_from_schema_file(schema_path)

            assert "mappings" in mapping
            assert "properties" in mapping["mappings"]
            assert "name" in mapping["mappings"]["properties"]
            assert "value" in mapping["mappings"]["properties"]
        finally:
            Path(schema_path).unlink()

    def test_file_not_found(self):
        """Test error handling for non-existent file."""
        generator = EsMappingGenerator()

        with pytest.raises(FileNotFoundError):
            generator.generate_from_schema_file("non_existent_file.json")

    def test_invalid_schema(self):
        """Test handling of invalid schema."""
        generator = EsMappingGenerator()

        # Test with non-dict input
        with pytest.raises(ValueError):
            generator.generate_from_schema("not a dict")

    def test_convenience_function(self):
        """Test the convenience function."""
        schema = {"type": "object", "properties": {"test_field": {"type": "string"}}}

        with tempfile.NamedTemporaryFile(mode="w", suffix=".json", delete=False) as f:
            json.dump(schema, f)
            schema_path = f.name

        try:
            mapping = generate_mapping(schema_path)
            assert "mappings" in mapping
            assert "properties" in mapping["mappings"]
            assert "test_field" in mapping["mappings"]["properties"]
        finally:
            Path(schema_path).unlink()

    def test_empty_schema_error(self):
        """Test error raising for problematic schemas."""
        # This should trigger an error instead of fallback
        schema = {}

        generator = EsMappingGenerator()
        with pytest.raises(
            RuntimeError, match="Failed to generate mapping from schema"
        ):
            generator.generate_from_schema(schema)


class TestFixAdditionalProperties:
    """Test cases for the _fix_additional_properties method."""

    def test_adds_dynamic_for_additional_properties_true(self):
        """Test that additionalProperties: true becomes dynamic: true."""
        generator = EsMappingGenerator()

        mapping = {
            "mappings": {
                "properties": {
                    "field1": {"type": "object", "properties": {}},
                    "field2": {"type": "string"},
                }
            }
        }

        schema = {
            "properties": {
                "field1": {"type": "object", "additionalProperties": True},
                "field2": {"type": "string"},
            }
        }

        result = generator._fix_additional_properties(mapping, schema)

        assert result["mappings"]["properties"]["field1"]["dynamic"] is True
        assert "dynamic" not in result["mappings"]["properties"]["field2"]

    def test_ignores_additional_properties_false(self):
        """Test that additionalProperties: false doesn't add dynamic."""
        generator = EsMappingGenerator()

        mapping = {"properties": {"field": {"type": "object", "properties": {}}}}
        schema = {"properties": {"field": {"additionalProperties": False}}}

        result = generator._fix_additional_properties(mapping, schema)

        assert "dynamic" not in result["properties"]["field"]

    def test_handles_nested_objects(self):
        """Test nested object handling."""
        generator = EsMappingGenerator()

        mapping = {
            "properties": {
                "parent": {
                    "properties": {"child": {"type": "object", "properties": {}}}
                }
            }
        }

        schema = {
            "properties": {
                "parent": {"properties": {"child": {"additionalProperties": True}}}
            }
        }

        result = generator._fix_additional_properties(mapping, schema)

        assert result["properties"]["parent"]["properties"]["child"]["dynamic"] is True

    def test_handles_empty_inputs(self):
        """Test edge cases with empty inputs."""
        generator = EsMappingGenerator()

        assert generator._fix_additional_properties({}, {}) == {}
        assert generator._fix_additional_properties({"properties": {}}, {}) == {
            "properties": {}
        }

    def test_three_level_nested_additional_properties(self):
        """Test 3-level nesting with mixed additionalProperties settings."""
        generator = EsMappingGenerator()

        # Create mapping with 3 levels: level1 -> level2 -> level3
        mapping = {
            "properties": {
                "level1": {
                    "properties": {
                        "level2": {
                            "properties": {
                                "level3": {"type": "object", "properties": {}}
                            }
                        }
                    }
                }
            }
        }

        # Schema: level1 has additionalProperties: false
        # level2 has additionalProperties: true
        # level3 has additionalProperties: false
        schema = {
            "properties": {
                "level1": {
                    "additionalProperties": False,
                    "properties": {
                        "level2": {
                            "additionalProperties": True,
                            "properties": {"level3": {"additionalProperties": False}},
                        }
                    },
                }
            }
        }

        result = generator._fix_additional_properties(mapping, schema)

        # level1 should NOT have dynamic (additionalProperties: false)
        assert "dynamic" not in result["properties"]["level1"]

        # level2 should have dynamic: true (additionalProperties: true)
        assert result["properties"]["level1"]["properties"]["level2"]["dynamic"] is True

        # level3 should NOT have dynamic (additionalProperties: false)
        level3 = result["properties"]["level1"]["properties"]["level2"]["properties"][
            "level3"
        ]
        assert "dynamic" not in level3


class TestRefFlatteningAndCycles:
    """Test reference flattening and cycle handling."""

    def test_shared_ref_used_twice_in_same_schema(self, tmp_path: Path):
        """Test shared reference usage.

        When the same child schema is referenced twice in the same parent,
        both branches should be flattened (not suppressed by a global 'visited').
        """
        shared = {"type": "object", "properties": {"s": {"type": "string"}}}
        parent = {
            "type": "object",
            "properties": {
                "a": {"$ref": "./Shared.json"},
                "b": {"$ref": "./Shared.json"},
            },
        }

        (tmp_path / "Shared.json").write_text(json.dumps(shared), encoding="utf-8")
        parent_path = tmp_path / "Parent.json"
        parent_path.write_text(json.dumps(parent), encoding="utf-8")

        gen = EsMappingGenerator()
        # Use the ref flattener directly to avoid ES mapping details
        flattened = gen._fix_schema_refs(
            json.loads(parent_path.read_text()), parent_path
        )

        assert "properties" in flattened
        assert "a" in flattened["properties"] and "b" in flattened["properties"]
        assert flattened["properties"]["a"]["properties"]["s"]["type"] == "string"
        assert flattened["properties"]["b"]["properties"]["s"]["type"] == "string"

    def test_self_recursive_schema_is_handled(self, tmp_path: Path):
        """Test self-referential schema handling.

        A self-referential schema (e.g., tree node) should not cause infinite recursion.
        The recursive edge should be safely stubbed/flattened.
        """
        node = {
            "type": "object",
            "properties": {
                "name": {"type": "string"},
                "children": {
                    "type": "array",
                    "items": {"$ref": "./Node.json"},
                },
            },
        }
        node_path = tmp_path / "Node.json"
        node_path.write_text(json.dumps(node), encoding="utf-8")

        gen = EsMappingGenerator()
        flattened = gen._fix_schema_refs(json.loads(node_path.read_text()), node_path)

        # We just assert the pass completes and structure is sensible.
        assert "properties" in flattened
        assert "children" in flattened["properties"]
        # items should be an object after flattening/stubbing the recursion
        items = flattened["properties"]["children"]["items"]
        assert isinstance(items, dict)
        assert items.get("type") == "object"

    def test_mutual_recursive_refs_are_handled(self, tmp_path: Path):
        """Test mutual recursion handling.

        Two files referencing each other should not cause infinite recursion.
        """
        a = {"type": "object", "properties": {"b": {"$ref": "./B.json"}}}
        b = {"type": "object", "properties": {"a": {"$ref": "./A.json"}}}

        a_path = tmp_path / "A.json"
        b_path = tmp_path / "B.json"
        a_path.write_text(json.dumps(a), encoding="utf-8")
        b_path.write_text(json.dumps(b), encoding="utf-8")

        gen = EsMappingGenerator()
        flattened_a = gen._fix_schema_refs(json.loads(a_path.read_text()), a_path)
        flattened_b = gen._fix_schema_refs(json.loads(b_path.read_text()), b_path)

        # Should complete and leave object stubs at the recursive edges
        assert flattened_a["properties"]["b"]["type"] == "object"
        assert flattened_b["properties"]["a"]["type"] == "object"

    def test_missing_ref_file_graceful(self, tmp_path: Path):
        """Test missing referenced file handling.

        Missing referenced file should not crash and should yield an object stub.
        """
        parent = {
            "type": "object",
            "properties": {"missing": {"$ref": "./DoesNotExist.json"}},
        }
        parent_path = tmp_path / "Parent.json"
        parent_path.write_text(json.dumps(parent), encoding="utf-8")

        gen = EsMappingGenerator()
        flattened = gen._fix_schema_refs(
            json.loads(parent_path.read_text()), parent_path
        )

        assert "properties" in flattened
        assert flattened["properties"]["missing"]["type"] == "object"


class TestFlatteningDetails:
    """Test various aspects of schema flattening."""

    def test_normalize_type_field_prefers_non_null(self, tmp_path: Path):
        """Test type normalization behavior.

        A union with 'null' should normalize to the first non-null type.
        """
        schema = {
            "type": "object",
            "properties": {
                "maybe_obj": {"type": ["null", "object"]},
                "maybe_str": {"type": ["string", "null"]},
                "only_null": {"type": ["null"]},
            },
        }
        schema_path = tmp_path / "S.json"
        schema_path.write_text(json.dumps(schema), encoding="utf-8")

        gen = EsMappingGenerator()
        flattened = gen._fix_schema_refs(
            json.loads(schema_path.read_text()), schema_path
        )

        assert flattened["properties"]["maybe_obj"]["type"] == "object"
        assert flattened["properties"]["maybe_str"]["type"] == "string"
        # our normalizer falls back to "string" for null-only lists
        assert flattened["properties"]["only_null"]["type"] == "string"

    def test_ensure_object_properties_added(self, tmp_path: Path):
        """Test object properties addition.

        Object fields without 'properties' should get an empty 'properties' dict
        to satisfy jsonschematomappings.
        """
        schema = {"type": "object", "properties": {"obj": {"type": "object"}}}
        p = tmp_path / "S.json"
        p.write_text(json.dumps(schema), encoding="utf-8")

        gen = EsMappingGenerator()
        flattened = gen._fix_schema_refs(json.loads(p.read_text()), p)

        assert "properties" in flattened["properties"]["obj"]
        assert flattened["properties"]["obj"]["properties"] == {}

    def test_preserve_additional_properties_from_ref(self, tmp_path: Path):
        """Test additionalProperties preservation from referenced schema.

        If the referenced schema sets additionalProperties, the flattened result
        should carry it over.
        """
        child = {
            "type": "object",
            "additionalProperties": False,
            "properties": {"x": {"type": "integer"}},
        }
        parent = {
            "type": "object",
            "properties": {"child": {"$ref": "./Child.json"}},
        }
        (tmp_path / "Child.json").write_text(json.dumps(child), encoding="utf-8")
        parent_path = tmp_path / "Parent.json"
        parent_path.write_text(json.dumps(parent), encoding="utf-8")

        gen = EsMappingGenerator()
        flattened = gen._fix_schema_refs(
            json.loads(parent_path.read_text()), parent_path
        )

        child_flat = flattened["properties"]["child"]
        assert child_flat.get("additionalProperties") is False
        # and properties merged
        assert child_flat["properties"]["x"]["type"] == "integer"

    def test_strip_problematic_id_fields(self, tmp_path: Path):
        """Test $id field stripping.

        $id beginning with file:// should be removed during flattening.
        """
        schema = {
            "$id": "file:///my/schema.json",
            "type": "object",
            "properties": {"a": {"type": "string"}},
        }
        p = tmp_path / "S.json"
        p.write_text(json.dumps(schema), encoding="utf-8")

        gen = EsMappingGenerator()
        flattened = gen._fix_schema_refs(json.loads(p.read_text()), p)

        assert "$id" not in flattened
        assert flattened["properties"]["a"]["type"] == "string"

    def test_merge_type_from_ref_when_missing_in_parent(self, tmp_path: Path):
        """Test type merging from referenced schema.

        If the parent node is just a $ref, the referenced 'type' should be carried over.
        """
        child = {"type": "object", "properties": {"k": {"type": "number"}}}
        parent = {"type": "object", "properties": {"c": {"$ref": "./Child.json"}}}

        (tmp_path / "Child.json").write_text(json.dumps(child), encoding="utf-8")
        parent_path = tmp_path / "Parent.json"
        parent_path.write_text(json.dumps(parent), encoding="utf-8")

        gen = EsMappingGenerator()
        flattened = gen._fix_schema_refs(
            json.loads(parent_path.read_text()), parent_path
        )

        assert flattened["properties"]["c"]["type"] == "object"
        assert flattened["properties"]["c"]["properties"]["k"]["type"] == "number"


class TestElasticsearchDateFormats:
    """Test Elasticsearch-specific date format handling."""

    def test_elasticsearch_date_type_conversion(self):
        """Test that type 'date' is converted to proper Elasticsearch date mapping."""
        schema = {
            "type": "object",
            "properties": {
                "timestamp": {
                    "type": "date",
                    "format": "strict_date_optional_time||epoch_millis",
                }
            },
        }

        generator = EsMappingGenerator()
        mapping = generator.generate_from_schema(schema)

        # Check that the date field is properly mapped
        timestamp_field = mapping["mappings"]["properties"]["timestamp"]
        assert timestamp_field["type"] == "date"
        assert timestamp_field["format"] == "strict_date_optional_time||epoch_millis"

    def test_elasticsearch_compound_date_formats(self):
        """Test handling of compound Elasticsearch date formats."""
        schema = {
            "type": "object",
            "properties": {
                "created_at": {
                    "type": "date",
                    "format": "epoch_millis||strict_date_optional_time",
                },
                "updated_at": {"type": "string", "format": "date-time"},
            },
        }

        generator = EsMappingGenerator()
        mapping = generator.generate_from_schema(schema)

        # Check compound format is preserved
        created_field = mapping["mappings"]["properties"]["created_at"]
        assert created_field["type"] == "date"
        assert created_field["format"] == "epoch_millis||strict_date_optional_time"

        # Check standard format is converted to Elasticsearch format
        updated_field = mapping["mappings"]["properties"]["updated_at"]
        assert updated_field["type"] == "date"
        assert updated_field["format"] == "strict_date_optional_time"

    def test_is_date_format_method(self):
        """Test the _is_date_format helper method."""
        generator = EsMappingGenerator()

        # Test standard formats
        assert generator._is_date_format("date-time") is True
        assert generator._is_date_format("date") is True
        assert generator._is_date_format("time") is True

        # Test Elasticsearch-specific formats
        assert generator._is_date_format("strict_date_optional_time") is True
        assert generator._is_date_format("epoch_millis") is True
        assert generator._is_date_format("strict_date") is True

        # Test compound formats
        assert (
            generator._is_date_format("strict_date_optional_time||epoch_millis") is True
        )
        assert generator._is_date_format("epoch_millis||strict_date") is True

        # Test non-date formats
        assert generator._is_date_format("email") is False
        assert generator._is_date_format("uri") is False
        assert generator._is_date_format("uuid") is False

    def test_normalize_elasticsearch_formats(self):
        """Test the _normalize_elasticsearch_formats method."""
        schema = {
            "type": "object",
            "properties": {
                "es_date": {
                    "type": "date",
                    "format": "strict_date_optional_time||epoch_millis",
                },
                "regular_string": {"type": "string"},
            },
        }

        generator = EsMappingGenerator()
        normalized = generator._normalize_elasticsearch_formats(schema)

        # Check that date type is converted to string for jsonschematomappings
        es_date_field = normalized["properties"]["es_date"]
        assert es_date_field["type"] == "string"
        assert es_date_field["format"] == "date-time"  # Normalized format
        assert (
            es_date_field["x-elasticsearch-format"]
            == "strict_date_optional_time||epoch_millis"
        )

        # Check that regular strings are unchanged
        regular_field = normalized["properties"]["regular_string"]
        assert regular_field["type"] == "string"
        assert "x-elasticsearch-format" not in regular_field
