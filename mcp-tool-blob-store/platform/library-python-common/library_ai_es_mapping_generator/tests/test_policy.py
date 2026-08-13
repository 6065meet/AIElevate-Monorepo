"""Tests for simplified mapping policy utilities."""

from library_ai_es_mapping_generator.policy import (
    create_mapping_config,
    get_default_base_document_mapping,
    get_field_overrides,
)


class TestPolicyUtilities:
    """Test cases for policy utility functions."""

    def test_get_default_base_document_mapping(self):
        """Test default base document mapping."""
        base_mapping = get_default_base_document_mapping()

        assert isinstance(base_mapping, dict)
        assert "_source" in base_mapping
        assert base_mapping["_source"]["enabled"] is True
        assert "dynamic" in base_mapping
        assert base_mapping["dynamic"] == "strict"

    def test_get_field_overrides(self):
        """Test field overrides configuration."""
        overrides = get_field_overrides()

        assert isinstance(overrides, dict)

        # Check some expected overrides
        assert "id" in overrides
        assert overrides["id"]["type"] == "keyword"

        assert "email" in overrides
        assert overrides["email"]["type"] == "keyword"

        assert "name" in overrides
        assert overrides["name"]["type"] == "text"
        assert "fields" in overrides["name"]
        assert overrides["name"]["fields"]["keyword"]["type"] == "keyword"

    def test_create_mapping_config_default(self):
        """Test creating mapping config with defaults."""
        config = create_mapping_config()

        assert isinstance(config, dict)
        assert "base_document_mapping" in config
        assert "field_overrides" in config

        # Check base mapping structure
        assert "_source" in config["base_document_mapping"]
        assert config["base_document_mapping"]["_source"]["enabled"] is True

        # Check field overrides exist
        assert isinstance(config["field_overrides"], dict)
        assert "id" in config["field_overrides"]

    def test_create_mapping_config_custom(self):
        """Test creating mapping config with custom values."""
        custom_base = {"dynamic": "false", "_source": {"enabled": False}}
        custom_overrides = {"custom_field": {"type": "date"}}

        config = create_mapping_config(
            field_overrides=custom_overrides, base_mapping=custom_base
        )

        assert config["base_document_mapping"] == custom_base
        assert config["field_overrides"] == custom_overrides

    def test_field_override_types(self):
        """Test that field overrides have proper types."""
        overrides = get_field_overrides()

        # Check timestamp fields
        for field in ["created_at", "updated_at", "timestamp", "date"]:
            if field in overrides:
                assert overrides[field]["type"] == "date"

        # Check keyword fields
        for field in ["status", "type", "category", "email", "url"]:
            if field in overrides:
                assert overrides[field]["type"] == "keyword"

        # Check text fields with keyword multi-field
        for field in ["name", "title"]:
            if field in overrides:
                assert overrides[field]["type"] == "text"
                assert "fields" in overrides[field]
                assert overrides[field]["fields"]["keyword"]["type"] == "keyword"
