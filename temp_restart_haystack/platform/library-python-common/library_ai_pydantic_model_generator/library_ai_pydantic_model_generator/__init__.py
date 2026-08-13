"""Ailevate Pydantic Model Generator.

This library provides utilities for generating Pydantic v2 models from JSON schemas
using the datamodel-code-generator library.
"""

# Try to import generated models if they exist
import sys
from pathlib import Path

from .batch_generator import generate_models
from .cli import main as cli_main
from .core_generator import PydanticModelGenerator

try:
    # Add the parent directory to sys.path temporarily to import
    # pydantic_generated_models
    parent_dir = Path(__file__).parent.parent
    if str(parent_dir) not in sys.path:
        sys.path.insert(0, str(parent_dir))

    import pydantic_generated_models
except (ImportError, SyntaxError):
    # Generated models haven't been created yet or contain stale syntax errors
    pydantic_generated_models = None

__all__ = ["PydanticModelGenerator", "generate_models", "cli_main"]

__version__ = "0.1.0"
