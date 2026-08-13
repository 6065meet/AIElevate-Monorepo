"""Tests for CLI module."""

import json
import tempfile
from pathlib import Path

import pytest

from library_ai_sqlalchemy_model_generator.cli import (
    generate_multiple_models,
    generate_single_model,
    validate_input_path,
)


@pytest.fixture
def temp_dir():
    """Create a temporary directory for test files."""
    with tempfile.TemporaryDirectory() as tmpdir:
        yield Path(tmpdir)


@pytest.fixture
def simple_schema(temp_dir):
    """Create a simple schema for testing."""
    schema = {
        "$schema": "http://json-schema.org/draft-07/schema#",
        "title": "TestModel",
        "type": "object",
        "properties": {
            "id": {"type": "string", "format": "uuid"},
            "name": {"type": "string", "maxLength": 100},
        },
        "required": ["name"],
    }

    schema_path = temp_dir / "test.json"
    with open(schema_path, "w") as f:
        json.dump(schema, f)

    return schema_path


class TestCLIFunctions:
    """Test suite for CLI functions."""

    def test_validate_input_path_valid_file(self, simple_schema):
        """Test validating a valid file path."""
        result = validate_input_path(str(simple_schema))
        assert result == simple_schema

    def test_validate_input_path_valid_directory(self, temp_dir):
        """Test validating a valid directory path."""
        result = validate_input_path(str(temp_dir))
        assert result == temp_dir

    def test_validate_input_path_invalid(self):
        """Test validating an invalid path."""
        with pytest.raises(FileNotFoundError):
            validate_input_path("nonexistent_path")

    def test_generate_single_model(self, simple_schema, temp_dir):
        """Test generating a single model."""
        output_path = temp_dir / "output.py"

        generate_single_model(
            input_path=simple_schema,
            output_path=output_path,
            table_name=None,
        )

        assert output_path.exists()
        content = output_path.read_text()
        assert "class TestModel" in content

    def test_generate_single_model_with_table_name(self, simple_schema, temp_dir):
        """Test generating a single model with custom table name."""
        output_path = temp_dir / "output.py"

        generate_single_model(
            input_path=simple_schema,
            output_path=output_path,
            table_name="custom_table",
        )

        content = output_path.read_text()
        assert '__tablename__ = "custom_table"' in content

    def test_generate_single_model_invalid_input(self, temp_dir):
        """Test generating model from directory (should fail)."""
        output_path = temp_dir / "output.py"

        with pytest.raises(ValueError, match="must be a file"):
            generate_single_model(
                input_path=temp_dir,
                output_path=output_path,
            )

    def test_generate_multiple_models(self, temp_dir):
        """Test generating multiple models from directory."""
        # Create schema directory
        schema_dir = temp_dir / "schemas"
        schema_dir.mkdir()

        # Create test schemas
        for i in range(3):
            schema = {
                "title": f"Model{i}",
                "type": "object",
                "properties": {
                    "id": {"type": "string", "format": "uuid"},
                    "field": {"type": "string"},
                },
            }
            with open(schema_dir / f"model{i}.json", "w") as f:
                json.dump(schema, f)

        output_dir = temp_dir / "models"

        generate_multiple_models(
            input_dir=schema_dir,
            output_dir=output_dir,
        )

        # Check all models were generated
        assert (output_dir / "model0.py").exists()
        assert (output_dir / "model1.py").exists()
        assert (output_dir / "model2.py").exists()

    def test_generate_multiple_models_invalid_input(self, simple_schema, temp_dir):
        """Test generating multiple models from file (should fail)."""
        output_dir = temp_dir / "models"

        with pytest.raises(ValueError, match="must be a directory"):
            generate_multiple_models(
                input_dir=simple_schema,
                output_dir=output_dir,
            )
