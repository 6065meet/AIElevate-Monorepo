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

    def test_array_ref_items_with_additional_properties_true(self):
        """$ref items with additionalProperties=true should map to dynamic true."""
        generator = EsMappingGenerator()

        with tempfile.TemporaryDirectory() as tmp_dir:
            tmp_path = Path(tmp_dir)
            entity_path = tmp_path / "clinical_note.json"
            schema_path = tmp_path / "root_schema.json"

            entity_schema = {
                "type": "object",
                "properties": {
                    "image_id": {"type": "string"},
                    "extracted_text": {"type": "string"},
                },
                "additionalProperties": True,
            }
            root_schema = {
                "type": "object",
                "properties": {
                    "clinical_notes": {
                        "type": "array",
                        "items": {"$ref": "./clinical_note.json"},
                    }
                },
            }

            entity_path.write_text(json.dumps(entity_schema), encoding="utf-8")
            schema_path.write_text(json.dumps(root_schema), encoding="utf-8")

            mapping = generator.generate_from_schema_file(schema_path)

        notes_mapping = mapping["mappings"]["properties"]["clinical_notes"]
        assert notes_mapping["dynamic"] is True
        assert "image_id" in notes_mapping.get("properties", {})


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

    def test_adds_dynamic_for_additional_properties_typed_schema(self):
        """Test that additionalProperties with a typed schema becomes dynamic: true.
        
        A typed additionalProperties schema (e.g. {"type": "string"}), used for
        key-value maps like HTTP headers, must also become dynamic: true. Only
        checking for the literal boolean `true` misses this common form and
        leaves the field strict, so Elasticsearch rejects any key it hasn't
        seen before (e.g. a new header name).
        """
        generator = EsMappingGenerator()

        mapping = {"properties": {"headers": {"type": "object", "properties": {}}}}
        schema = {
            "properties": {
                "headers": {
                    "type": ["object", "null"],
                    "additionalProperties": {"type": "string"},
                }
            }
        }

        result = generator._fix_additional_properties(mapping, schema)

        assert result["properties"]["headers"]["dynamic"] is True

    def test_adds_dynamic_for_array_items_additional_properties_true(self):
        """Arrays of object items should honor items.additionalProperties=true."""
        generator = EsMappingGenerator()

        mapping = {
            "mappings": {
                "properties": {
                    "notes": {
                        "type": "nested",
                        "properties": {},
                    }
                }
            }
        }

        schema = {
            "properties": {
                "notes": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "additionalProperties": True,
                    },
                }
            }
        }

        result = generator._fix_additional_properties(mapping, schema)

        assert result["mappings"]["properties"]["notes"]["dynamic"] is True

    def test_ignores_array_items_additional_properties_false(self):
        """Arrays should stay strict when items.additionalProperties=false."""
        generator = EsMappingGenerator()

        mapping = {
            "properties": {
                "notes": {
                    "type": "nested",
                    "properties": {},
                }
            }
        }

        schema = {
            "properties": {
                "notes": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "additionalProperties": False,
                    },
                }
            }
        }

        result = generator._fix_additional_properties(mapping, schema)

        assert "dynamic" not in result["properties"]["notes"]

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


class TestCustomSchemaMetadata:
    """Test preservation of selected custom x-field metadata."""

    def test_collects_custom_schema_metadata(self):
        """Collect selected x-field metadata by dotted path."""
        schema = {
            "type": "object",
            "properties": {
                "claim_id": {
                    "type": "string",
                    "x-discovery": {
                        "semantic_type": "claim_identifier",
                        "relationships": {"privacy_level": "none"},
                    },
                    "x-collection": {"source": "input"},
                },
                "items": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "properties": {
                            "code": {
                                "type": "string",
                                "x-discovery": {"semantic_type": "diagnosis_code"},
                                "x-collection": {
                                    "source": "MSSQL",
                                    "mappings": [
                                        {
                                            "sql_table": "dbo.codes",
                                            "sql_column": "code",
                                        }
                                    ],
                                },
                            }
                        },
                    },
                },
            },
        }

        generator = EsMappingGenerator()
        metadata = generator._collect_custom_schema_metadata(schema)

        assert metadata["claim_id"] == {
            "semantic_type": "claim_identifier",
            "privacy_level": "none",
            "source": "input",
        }
        assert metadata["items.code"] == {
            "semantic_type": "diagnosis_code",
            "source": "MSSQL",
            "mappings": [{"sql_table": "dbo.codes", "sql_column": "code"}],
        }

    def test_attaches_field_metadata_to_mapping_meta(self):
        """Generated mappings should preserve selected x-field metadata in _meta."""
        schema = {
            "type": "object",
            "properties": {
                "claim_id": {
                    "type": "string",
                    "x-discovery": {
                        "semantic_type": "claim_identifier",
                        "relationships": {"privacy_level": "none"},
                    },
                    "x-collection": {"source": "input"},
                }
            },
        }

        generator = EsMappingGenerator()
        mapping = generator.generate_from_schema(schema)

        assert mapping["mappings"]["_meta"]["field_metadata"] == {
            "claim_id": {
                "semantic_type": "claim_identifier",
                "privacy_level": "none",
                "source": "input",
            }
        }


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


class TestDefaultPropagationToMeta:
    """Tests that JSON Schema 'default' values are attached to ES mapping as meta.default."""  # noqa

    def test_root_scalar_defaults_string_on_meta_nonstring_in_mapping_meta(self):
        """String defaults go to field meta; non-strings only to mappings._meta.defaults."""  # noqa
        schema = {
            "type": "object",
            "properties": {
                "id": {"type": "string", "default": ""},
                "name": {"type": "string", "default": "Unnamed"},
                "type": {"type": "string", "default": "sql"},
                "count": {"type": "integer", "default": 0},
                "enabled": {"type": "boolean", "default": True},
            },
        }

        gen = EsMappingGenerator()
        mapping = gen.generate_from_schema(schema)
        props = mapping["mappings"]["properties"]
        defaults = mapping["mappings"].get("_meta", {}).get("defaults", {})

        # String defaults: present on field-level meta
        assert props["id"]["meta"]["default"] == ""
        assert props["name"]["meta"]["default"] == "Unnamed"
        assert props["type"]["meta"]["default"] == "sql"

        # Non-string defaults: not on field meta...
        assert "meta" not in props["count"]
        assert "meta" not in props["enabled"]
        # ...but present in mappings._meta.defaults
        assert defaults["count"] == 0
        assert defaults["enabled"] is True

    def test_nested_object_defaults_string_on_meta_nonstring_in_mapping_meta(self):
        """Nested string defaults go to field meta; nested non-strings only to mappings._meta.defaults."""  # noqa
        schema = {
            "type": "object",
            "properties": {
                "config": {
                    "type": "object",
                    "properties": {
                        "host": {"type": "string", "default": ""},
                        "port": {"type": "integer", "default": 5432},
                        "user": {"type": "string", "default": "postgres"},
                    },
                }
            },
        }

        gen = EsMappingGenerator()
        mapping = gen.generate_from_schema(schema)

        cfg = mapping["mappings"]["properties"]["config"]["properties"]
        defaults = mapping["mappings"].get("_meta", {}).get("defaults", {})

        # String defaults attached to field meta
        assert cfg["host"]["meta"]["default"] == ""
        assert cfg["user"]["meta"]["default"] == "postgres"

        # Integer default is not attached to field meta...
        assert "meta" not in cfg["port"]
        # ...but appears in mappings._meta.defaults with dotted path
        assert defaults["config.port"] == 5432

    def test_defaults_in_ref_schema_string_on_meta_nonstring_in_mapping_meta(
        self,
        tmp_path: Path,
    ):
        """Defaults from $ref: strings on field meta, non-strings only in mappings._meta.defaults."""  # noqa
        ref_schema = {
            "type": "object",
            "properties": {
                "host": {"type": "string", "default": ""},
                "port": {"type": "integer", "default": 0},
                "user": {"type": "string", "default": ""},
                "password": {"type": "string", "default": ""},
                "database": {"type": "string", "default": ""},
                "type": {"type": "string", "enum": ["sql", "api"], "default": "sql"},
            },
        }
        ref_path = tmp_path / "entities" / "config.json"
        ref_path.parent.mkdir(parents=True, exist_ok=True)
        ref_path.write_text(json.dumps(ref_schema), encoding="utf-8")

        parent = {
            "type": "object",
            "properties": {
                "config": {"$ref": "./entities/config.json"},
                "frequency": {
                    "type": "string",
                    "enum": ["hourly", "daily", "every 12 hours"],
                    "default": "daily",
                },
            },
        }
        parent_path = tmp_path / "connection.json"
        parent_path.write_text(json.dumps(parent), encoding="utf-8")

        gen = EsMappingGenerator()
        mapping = gen.generate_from_schema_file(parent_path)

        props = mapping["mappings"]["properties"]
        cfg = props["config"]["properties"]
        defaults = mapping["mappings"].get("_meta", {}).get("defaults", {})

        # Root string default from parent on field meta
        assert props["frequency"]["meta"]["default"] == "daily"

        # Referenced string defaults on field meta
        assert cfg["host"]["meta"]["default"] == ""
        assert cfg["user"]["meta"]["default"] == ""
        assert cfg["password"]["meta"]["default"] == ""
        assert cfg["database"]["meta"]["default"] == ""
        assert cfg["type"]["meta"]["default"] == "sql"

        # Non-string referenced defaults NOT on field meta...
        assert "meta" not in cfg["port"]
        # ...but present in mappings._meta.defaults with dotted path
        assert defaults["config.port"] == 0

    def test_array_field_default_is_not_on_field_meta_but_is_in_mapping_defaults(self):
        """Array defaults (non-string) should NOT go to field meta; only to mappings._meta.defaults."""  # noqa
        schema = {
            "type": "object",
            "properties": {
                "tags": {
                    "type": "array",
                    "default": [],
                    "items": {"type": "string"},
                }
            },
        }

        gen = EsMappingGenerator()
        mapping = gen.generate_from_schema(schema)
        tags = mapping["mappings"]["properties"]["tags"]
        defaults = mapping["mappings"].get("_meta", {}).get("defaults", {})

        # Field-level meta should not exist for non-string defaults
        assert "meta" not in tags or "default" not in tags.get("meta", {})

        # But the default must be present in mappings._meta.defaults
        assert defaults["tags"] == []

    def test_no_defaults_yields_no_meta_default_keys(self):
        """Test that absence of defaults results in no meta.default keys."""
        schema = {
            "type": "object",
            "properties": {
                "a": {"type": "string"},
                "b": {
                    "type": "object",
                    "properties": {"c": {"type": "integer"}},
                },
            },
        }

        gen = EsMappingGenerator()
        mapping = gen.generate_from_schema(schema)

        a = mapping["mappings"]["properties"]["a"]
        b = mapping["mappings"]["properties"]["b"]
        c = b["properties"]["c"]

        assert "meta" not in a
        assert "meta" not in b  # parent object has no default
        assert "meta" not in c

    def test_field_meta_accepts_stringified_numbers_but_not_numeric_defaults(self):
        """If a numeric default is provided as a string, it can be attached to field meta."""  # noqa
        schema = {
            "type": "object",
            "properties": {
                "port_str": {"type": "string", "default": "5432"},
                "port_num": {"type": "integer", "default": 5432},
            },
        }

        gen = EsMappingGenerator()
        mapping = gen.generate_from_schema(schema)
        props = mapping["mappings"]["properties"]
        defaults = mapping["mappings"].get("_meta", {}).get("defaults", {})

        # string "5432" is allowed on field meta
        assert props["port_str"]["meta"]["default"] == "5432"

        # numeric 5432 is NOT on field meta...
        assert "meta" not in props["port_num"]
        # ...but is present in mappings._meta.defaults
        assert defaults["port_num"] == 5432

    def test_boolean_defaults_not_on_field_meta_but_in_mapping_defaults(self):
        """Boolean defaults should NOT go to field meta; only to mappings._meta.defaults."""  # noqa
        schema = {
            "type": "object",
            "properties": {
                "enabled": {"type": "boolean", "default": True},
                "flag": {"type": "boolean", "default": False},
            },
        }

        gen = EsMappingGenerator()
        mapping = gen.generate_from_schema(schema)
        props = mapping["mappings"]["properties"]
        defaults = mapping["mappings"].get("_meta", {}).get("defaults", {})

        assert "meta" not in props["enabled"]
        assert "meta" not in props["flag"]
        assert defaults["enabled"] is True
        assert defaults["flag"] is False

    def test_nested_array_defaults_in_mapping_defaults_only(self):
        """Nested array defaults should NOT go to field meta; only to mappings._meta.defaults."""  # noqa
        schema = {
            "type": "object",
            "properties": {
                "config": {
                    "type": "object",
                    "properties": {
                        "tags": {
                            "type": "array",
                            "default": ["a", "b"],
                            "items": {"type": "string"},
                        }
                    },
                }
            },
        }

        gen = EsMappingGenerator()
        mapping = gen.generate_from_schema(schema)
        cfg = mapping["mappings"]["properties"]["config"]["properties"]
        defaults = mapping["mappings"].get("_meta", {}).get("defaults", {})

        assert "meta" not in cfg["tags"] or "default" not in cfg["tags"].get("meta", {})
        assert defaults["config.tags"] == ["a", "b"]

    def test_date_field_default_string_attached_and_preserves_format(self):
        """Date fields keep ES date mapping; string default attaches to field meta."""
        schema = {
            "type": "object",
            "properties": {
                "created_at": {
                    "type": "date",
                    "format": "strict_date_optional_time||epoch_millis",
                    "default": "1970-01-01T00:00:00+00:00",
                }
            },
        }

        gen = EsMappingGenerator()
        mapping = gen.generate_from_schema(schema)
        field = mapping["mappings"]["properties"]["created_at"]

        # Mapping restored to date with original format
        assert field["type"] == "date"
        assert field["format"] == "strict_date_optional_time||epoch_millis"

        # Default is a string, so allowed on field meta
        assert field["meta"]["default"] == "1970-01-01T00:00:00+00:00"

    def test__meta_defaults_always_present_when_any_default_exists(self):
        """When any defaults exist (of any type), mappings._meta.defaults is emitted."""
        schema = {
            "type": "object",
            "properties": {
                "a": {"type": "integer", "default": 1},
                "b": {"type": "string", "default": "x"},
            },
        }
        gen = EsMappingGenerator()
        mapping = gen.generate_from_schema(schema)

        defaults = mapping["mappings"].get("_meta", {}).get("defaults", {})
        assert defaults  # not empty
        assert defaults["a"] == 1
        assert defaults["b"] == "x"

    def test_ref_schema_with_mixed_defaults_flattens_and_emits_defaults(
        self, tmp_path: Path
    ):
        """$ref flattening preserves defaults under dotted paths in mappings._meta.defaults."""  # noqa
        child = {
            "type": "object",
            "properties": {
                "threshold": {"type": "integer", "default": 10},
                "label": {"type": "string", "default": "low"},
            },
        }
        (tmp_path / "Child.json").write_text(json.dumps(child), encoding="utf-8")
        parent = {
            "type": "object",
            "properties": {"rule": {"$ref": "./Child.json"}},
        }
        parent_path = tmp_path / "Parent.json"
        parent_path.write_text(json.dumps(parent), encoding="utf-8")

        gen = EsMappingGenerator()
        mapping = gen.generate_from_schema_file(parent_path)

        props = mapping["mappings"]["properties"]["rule"]["properties"]
        defaults = mapping["mappings"].get("_meta", {}).get("defaults", {})

        # string default attached to field meta
        assert props["label"]["meta"]["default"] == "low"

        # non-string default not on field meta, but in mappings._meta.defaults
        assert "meta" not in props["threshold"]
        assert defaults["rule.threshold"] == 10
