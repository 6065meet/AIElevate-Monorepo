"""Unit tests for the PydanticModelGenerator class."""

import json
import tempfile
from pathlib import Path
from unittest.mock import Mock, patch

import pytest

from library_ai_pydantic_model_generator.core_generator import PydanticModelGenerator


class TestPydanticModelGenerator:
    """Test cases for PydanticModelGenerator."""

    def setup_method(self) -> None:
        """Set up test fixtures."""
        self.generator = PydanticModelGenerator()

    def test_init(self) -> None:
        """Test generator initialization."""
        assert self.generator is not None
        assert hasattr(self.generator, "log")

    def test_generate_from_schema_file_not_found(self) -> None:
        """Test handling of non-existent schema file."""
        with pytest.raises(FileNotFoundError):
            self.generator.generate_from_schema(
                schema_path="nonexistent.json", output_path="output.py"
            )

    def test_generate_from_schema_success(self) -> None:
        """Test successful model generation from schema."""
        sample_schema = {
            "$schema": "https://json-schema.org/draft/2020-12/schema",
            "title": "TestModel",
            "type": "object",
            "properties": {
                "id": {"type": "string", "description": "Unique identifier"},
                "name": {"type": "string", "description": "Name field"},
            },
            "required": ["id"],
        }

        with tempfile.TemporaryDirectory() as temp_dir:
            schema_path = Path(temp_dir) / "test_schema.json"
            output_path = Path(temp_dir) / "test_model.py"

            # Write schema file
            with open(schema_path, "w") as f:
                json.dump(sample_schema, f)

            # Generate model
            self.generator.generate_from_schema(
                schema_path=schema_path, output_path=output_path
            )

            # Verify output file was created
            assert output_path.exists()

            # Verify content contains expected elements
            content = output_path.read_text()
            assert "class TestModel" in content
            assert "BaseModel" in content
            assert "id:" in content

    def test_generate_from_schema_with_class_name(self) -> None:
        """Test model generation with custom class name."""
        sample_schema = {
            "$schema": "https://json-schema.org/draft/2020-12/schema",
            "type": "object",
            "properties": {"value": {"type": "string"}},
        }

        with tempfile.TemporaryDirectory() as temp_dir:
            schema_path = Path(temp_dir) / "schema.json"
            output_path = Path(temp_dir) / "model.py"

            with open(schema_path, "w") as f:
                json.dump(sample_schema, f)

            self.generator.generate_from_schema(
                schema_path=schema_path,
                output_path=output_path,
                class_name="CustomModel",
            )

            assert output_path.exists()
            content = output_path.read_text()
            assert "class CustomModel" in content

    @patch("library_ai_pydantic_model_generator.core_generator.generate")
    def test_generate_from_schema_exception_handling(self, mock_generate: Mock) -> None:
        """Test exception handling during generation."""
        mock_generate.side_effect = Exception("Generation failed")

        sample_schema = {"type": "object"}

        with tempfile.TemporaryDirectory() as temp_dir:
            schema_path = Path(temp_dir) / "schema.json"
            output_path = Path(temp_dir) / "model.py"

            with open(schema_path, "w") as f:
                json.dump(sample_schema, f)

            with pytest.raises(Exception, match="Generation failed"):
                self.generator.generate_from_schema(
                    schema_path=schema_path, output_path=output_path
                )

    def test_generate_from_multiple_schemas_directory_not_found(self) -> None:
        """Test handling of non-existent schema directory."""
        with pytest.raises(FileNotFoundError):
            self.generator.generate_from_multiple_schemas(
                schema_dir="nonexistent_dir", output_dir="output_dir"
            )

    def test_generate_from_multiple_schemas_no_files(self) -> None:
        """Test handling of directory with no matching files."""
        with tempfile.TemporaryDirectory() as temp_dir:
            schema_dir = Path(temp_dir) / "schemas"
            output_dir = Path(temp_dir) / "output"
            schema_dir.mkdir()

            # This should not raise an exception, just log a warning
            self.generator.generate_from_multiple_schemas(
                schema_dir=schema_dir, output_dir=output_dir, pattern="*.json"
            )

            # Output directory should still be created
            assert output_dir.exists()

    def test_generate_from_multiple_schemas_success(self) -> None:
        """Test successful generation from multiple schemas."""
        schemas = {
            "user.json": {
                "title": "User",
                "type": "object",
                "properties": {"id": {"type": "string"}, "name": {"type": "string"}},
            },
            "product.json": {
                "title": "Product",
                "type": "object",
                "properties": {"id": {"type": "string"}, "price": {"type": "number"}},
            },
        }

        with tempfile.TemporaryDirectory() as temp_dir:
            schema_dir = Path(temp_dir) / "schemas"
            output_dir = Path(temp_dir) / "output"
            schema_dir.mkdir()

            # Create schema files
            for filename, schema in schemas.items():
                with open(schema_dir / filename, "w") as f:
                    json.dump(schema, f)

            self.generator.generate_from_multiple_schemas(
                schema_dir=schema_dir, output_dir=output_dir
            )

            # Verify output files were created
            assert (output_dir / "user.py").exists()
            assert (output_dir / "product.py").exists()

            # Verify content
            user_content = (output_dir / "user.py").read_text()
            assert "class User" in user_content

            product_content = (output_dir / "product.py").read_text()
            assert "class Product" in product_content

    def test_generate_from_multiple_schemas_custom_pattern(self) -> None:
        """Test generation with custom file pattern."""
        with tempfile.TemporaryDirectory() as temp_dir:
            schema_dir = Path(temp_dir) / "schemas"
            output_dir = Path(temp_dir) / "output"
            schema_dir.mkdir()

            # Create files with different extensions
            schema_json = {"type": "object", "title": "JsonSchema"}
            schema_yaml = {"type": "object", "title": "YamlSchema"}

            with open(schema_dir / "test.json", "w") as f:
                json.dump(schema_json, f)
            with open(schema_dir / "test.yaml", "w") as f:
                json.dump(schema_yaml, f)  # For simplicity, using JSON format

            # Generate only JSON files
            self.generator.generate_from_multiple_schemas(
                schema_dir=schema_dir, output_dir=output_dir, pattern="*.json"
            )

            # Only JSON file should be processed
            assert (output_dir / "test.py").exists()
            generated_files = list(output_dir.glob("*.py"))
            assert not (output_dir / "test.py").exists() or len(generated_files) == 1

    def test_rename_main_class_functionality(self):
        """Test the class renaming functionality."""
        generator = PydanticModelGenerator()

        with tempfile.TemporaryDirectory() as temp_dir:
            # Create a test file with a class to rename
            test_content = '''"""Test module."""
from pydantic import BaseModel

class OriginalClass(BaseModel):
    """Test class."""
    id: str
    name: str
'''

            test_file = Path(temp_dir) / "test_rename.py"
            test_file.write_text(test_content)

            # Test renaming
            generator._rename_main_class_if_needed(test_file, "RenamedClass")

            # Check that the class was renamed
            updated_content = test_file.read_text()
            assert "class RenamedClass(BaseModel):" in updated_content
            assert "class OriginalClass(BaseModel):" not in updated_content

    def test_rename_main_class_no_change_needed(self):
        """Test class renaming when no change is needed."""
        generator = PydanticModelGenerator()

        with tempfile.TemporaryDirectory() as temp_dir:
            # Create a test file with the desired class name
            test_content = '''"""Test module."""
from pydantic import BaseModel

class DesiredClass(BaseModel):
    """Test class."""
    id: str
'''

            test_file = Path(temp_dir) / "test_no_rename.py"
            test_file.write_text(test_content)

            # Test that no renaming occurs
            generator._rename_main_class_if_needed(test_file, "DesiredClass")

            # Check that the content is unchanged
            updated_content = test_file.read_text()
            assert "class DesiredClass(BaseModel):" in updated_content
            assert updated_content == test_content

    def test_rename_main_class_no_class_found(self):
        """Test class renaming when no class is found in the file."""
        generator = PydanticModelGenerator()

        with tempfile.TemporaryDirectory() as temp_dir:
            # Create a test file with no classes
            test_content = '''"""Test module with no classes."""
import json

def some_function():
    pass
'''

            test_file = Path(temp_dir) / "test_no_class.py"
            test_file.write_text(test_content)

            # Test that no error occurs when no class is found
            generator._rename_main_class_if_needed(test_file, "SomeClass")

            # Check that the content is unchanged
            updated_content = test_file.read_text()
            assert updated_content == test_content
