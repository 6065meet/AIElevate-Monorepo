"""Unit tests for the batch_generator module."""

import json
import tempfile
from pathlib import Path
from unittest.mock import patch

import pytest

from library_ai_pydantic_model_generator.batch_generator import (
    _generate_models_init,
    generate_models,
)


@pytest.fixture
def temp_paths():
    """Provide temporary input and output paths for tests."""
    with tempfile.TemporaryDirectory() as temp_dir:
        input_path = Path(temp_dir) / "schemas"
        output_path = Path(temp_dir) / "models"
        input_path.mkdir()
        yield input_path, output_path


def test_generate_models_success(temp_paths):
    """Test successful generation of models."""
    input_path, output_path = temp_paths
    schema1 = {
        "title": "Model1",
        "type": "object",
        "properties": {"id": {"type": "string"}},
    }
    (input_path / "schema1.json").write_text(json.dumps(schema1))

    def create_dummy_file(*args, **kwargs):
        output_path.mkdir(exist_ok=True)
        (output_path / "model1.py").write_text(
            "from pydantic import BaseModel\n\nclass Model1(BaseModel):\n    pass"
        )

    with patch(
        "library_ai_pydantic_model_generator.batch_generator.PydanticModelGenerator"
    ) as mock_generator:
        mock_generator.return_value.generate_from_multiple_schemas.side_effect = (
            create_dummy_file
        )
        generate_models(input_path, output_path)
        mock_generator.return_value.generate_from_multiple_schemas.assert_called_once_with(
            input_path, output_path
        )

    init_file = output_path / "__init__.py"
    assert init_file.exists()
    content = init_file.read_text()
    assert "from .model1 import Model1" in content
    assert '"Model1",' in content


def test_generate_models_input_not_found(temp_paths):
    """Test generate_models with a non-existent input path."""
    _, output_path = temp_paths
    with pytest.raises(SystemExit) as exc_info:
        generate_models(Path("nonexistent"), output_path)
    assert exc_info.value.code == 1


def test_generate_models_cleans_output_dir(temp_paths):
    """Test that the output directory is cleaned before generation."""
    input_path, output_path = temp_paths
    output_path.mkdir()
    stale_file = output_path / "stale_file.py"
    stale_file.touch()
    assert stale_file.exists()

    with patch(
        "library_ai_pydantic_model_generator.batch_generator.PydanticModelGenerator"
    ):
        generate_models(input_path, output_path)

    assert not stale_file.exists()


def test_generate_models_generator_exception(temp_paths):
    """Test exception handling during model generation."""
    input_path, output_path = temp_paths
    with patch(
        "library_ai_pydantic_model_generator.batch_generator.PydanticModelGenerator"
    ) as mock_generator:
        mock_generator.return_value.generate_from_multiple_schemas.side_effect = (
            Exception("Gen Error")
        )
        with pytest.raises(SystemExit) as exc_info:
            generate_models(input_path, output_path)
        assert exc_info.value.code == 1


def test_generate_models_init_generation(temp_paths):
    """Test the generation of the __init__.py file."""
    _, output_path = temp_paths
    output_path.mkdir()
    model1_content = (
        "from pydantic import BaseModel\n\nclass Model1(BaseModel):\n    pass"
    )
    (output_path / "model1.py").write_text(model1_content)

    model2_content = (
        "from pydantic import BaseModel\n\nclass Model2(BaseModel):\n    pass"
    )
    (output_path / "model2.py").write_text(model2_content)

    _generate_models_init(output_path)

    init_file = output_path / "__init__.py"
    assert init_file.exists()

    content = init_file.read_text()
    assert "from .model1 import Model1" in content
    assert "from .model2 import Model2" in content
    assert '"Model1",' in content
    assert '"Model2",' in content


def test_generate_models_init_no_py_files(temp_paths):
    """Test __init__.py generation with no python files."""
    _, output_path = temp_paths
    output_path.mkdir()
    _generate_models_init(output_path)
    # Should create an empty __init__.py to make it a package
    init_file = output_path / "__init__.py"
    assert init_file.exists()
    content = init_file.read_text()
    assert "Generated Pydantic models package" in content


def test_generate_models_init_ast_parse_error(temp_paths):
    """Test __init__.py generation with a file that fails AST parsing."""
    _, output_path = temp_paths
    output_path.mkdir()
    (output_path / "invalid.py").write_text("this is not valid python")

    _generate_models_init(output_path)

    init_file = output_path / "__init__.py"
    assert init_file.exists()
    content = init_file.read_text()
    assert "from .invalid import *" in content
