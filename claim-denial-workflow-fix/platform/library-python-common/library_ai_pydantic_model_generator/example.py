"""Comprehensive example usage of the Pydantic Model Generator.

This example demonstrates various ways to use the library:
1. Basic model generation from JSON schema
2. Batch generation from multiple schemas
3. Using generated models for validation
4. Error handling and best practices

Usage:
    poetry run python examples/example.py
"""

import json
import tempfile
from pathlib import Path

from pydantic import BaseModel, ValidationError

from library_ai_pydantic_model_generator import PydanticModelGenerator


def example_1_basic_generation():
    """Demonstrate basic usage of the Pydantic Model Generator."""
    print("🔹 Example 1: Basic Model Generation")
    print("=" * 50)

    # Sample JSON schema for a User model
    user_schema = {
        "$schema": "http://json-schema.org/draft-07/schema#",
        "title": "User",
        "type": "object",
        "properties": {
            "id": {"type": "integer", "description": "User ID"},
            "name": {"type": "string", "description": "User name"},
            "email": {
                "type": "string",
                "format": "email",
                "description": "User email address",
            },
            "age": {"type": "integer", "minimum": 0, "description": "User age"},
            "is_active": {
                "type": "boolean",
                "description": "Whether the user is active",
            },
            "tags": {
                "type": "array",
                "items": {"type": "string"},
                "description": "User tags",
            },
        },
        "required": ["id", "name", "email"],
    }

    # Create temporary files for input and output
    with tempfile.NamedTemporaryFile(
        mode="w", suffix=".json", delete=False
    ) as input_file:
        json.dump(user_schema, input_file, indent=2)
        input_path = Path(input_file.name)

    with tempfile.NamedTemporaryFile(
        mode="w", suffix=".py", delete=False
    ) as output_file:
        output_path = Path(output_file.name)

    try:
        # Generate Pydantic models
        generator = PydanticModelGenerator()
        generator.generate_from_schema(
            schema_path=input_path,
            output_path=output_path,
            class_name="UserModel",  # Custom class name
        )

        # Read and display the generated models
        print("📝 Generated Pydantic model:")
        with open(output_path) as f:
            generated_code = f.read()
            print(generated_code)

        print("✅ Basic generation completed successfully!\n")

    except Exception as e:
        print(f"❌ Error in basic generation: {e}\n")

    finally:
        # Clean up temporary files
        input_path.unlink(missing_ok=True)
        output_path.unlink(missing_ok=True)


def example_2_batch_generation():
    """Demonstrate batch generation from multiple schemas."""
    print("🔹 Example 2: Batch Generation from Multiple Schemas")
    print("=" * 50)

    # Create multiple schemas
    schemas = {
        "product.json": {
            "$schema": "http://json-schema.org/draft-07/schema#",
            "title": "Product",
            "type": "object",
            "properties": {
                "id": {"type": "string", "description": "Product ID"},
                "name": {"type": "string", "description": "Product name"},
                "price": {
                    "type": "number",
                    "minimum": 0,
                    "description": "Product price",
                },
                "in_stock": {
                    "type": "boolean",
                    "description": "Whether product is in stock",
                },
            },
            "required": ["id", "name", "price"],
        },
        "order.json": {
            "$schema": "http://json-schema.org/draft-07/schema#",
            "title": "Order",
            "type": "object",
            "properties": {
                "order_id": {"type": "string", "description": "Order ID"},
                "customer_email": {"type": "string", "format": "email"},
                "total": {"type": "number", "minimum": 0},
                "items": {
                    "type": "array",
                    "items": {"type": "string"},
                    "description": "List of product IDs",
                },
            },
            "required": ["order_id", "customer_email", "total"],
        },
    }

    # Create temporary directories
    with tempfile.TemporaryDirectory() as temp_dir:
        schemas_dir = Path(temp_dir) / "schemas"
        output_dir = Path(temp_dir) / "models"

        schemas_dir.mkdir()
        output_dir.mkdir()

        # Write schema files
        for filename, schema in schemas.items():
            schema_file = schemas_dir / filename
            with open(schema_file, "w") as f:
                json.dump(schema, f, indent=2)

        try:
            # Generate models from multiple schemas
            generator = PydanticModelGenerator()
            generator.generate_from_multiple_schemas(
                schema_dir=schemas_dir, output_dir=output_dir, pattern="*.json"
            )

            # Display generated files
            print("📁 Generated files:")
            for py_file in output_dir.glob("*.py"):
                print(f"  📄 {py_file.name}")
                with open(py_file) as f:
                    print(f"     Preview: {f.read()[:200]}...\n")

            print("✅ Batch generation completed successfully!\n")

        except Exception as e:
            print(f"❌ Error in batch generation: {e}\n")


def example_3_model_validation():
    """Demonstrate using generated models (if available) for validation."""
    print("🔹 Example 3: Model Validation (Demo)")
    print("=" * 50)

    # Create a simple User model for demonstration
    # (In real usage, this would be imported from pydantic_generated_models)

    class DemoUser(BaseModel):
        """Demo User model for validation example."""

        id: int
        name: str
        email: str
        age: int | None = None
        is_active: bool = True

    # Test data scenarios
    test_cases = [
        {
            "name": "Valid user",
            "data": {
                "id": 1,
                "name": "John Doe",
                "email": "john@example.com",
                "age": 30,
                "is_active": True,
            },
            "should_pass": True,
        },
        {
            "name": "Missing required field",
            "data": {
                "name": "Jane Doe",
                "email": "jane@example.com",
            },
            "should_pass": False,
        },
        {
            "name": "Invalid email format",
            "data": {
                "id": 2,
                "name": "Bob Smith",
                "email": "not-an-email",
            },
            "should_pass": False,
        },
        {
            "name": "Negative age",
            "data": {
                "id": 3,
                "name": "Alice Johnson",
                "email": "alice@example.com",
                "age": -5,
            },
            "should_pass": True,  # Our demo model doesn't enforce age >= 0
        },
    ]

    for test_case in test_cases:
        print(f"🧪 Testing: {test_case['name']}")
        try:
            user = DemoUser(**test_case["data"])
            print(f"   ✅ Valid! Created user: {user.name} ({user.email})")

            if not test_case["should_pass"]:
                print("   ⚠️  Expected this to fail, but it passed")

        except ValidationError as e:
            print(f"   ❌ Validation failed: {e}")

            if test_case["should_pass"]:
                print("   ⚠️  Expected this to pass, but it failed")

        print()

    print("✅ Validation examples completed!\n")


def example_4_error_handling():
    """Demonstrate error handling and best practices."""
    print("🔹 Example 4: Error Handling and Best Practices")
    print("=" * 50)

    generator = PydanticModelGenerator()

    # Test 1: Non-existent schema file
    print("🧪 Test 1: Non-existent schema file")
    try:
        generator.generate_from_schema(
            schema_path="non_existent_file.json", output_path="output.py"
        )
    except FileNotFoundError as e:
        print(f"   ✅ Correctly caught FileNotFoundError: {e}")
    except Exception as e:
        print(f"   ❌ Unexpected error: {e}")
    print()

    # Test 2: Invalid JSON schema
    print("🧪 Test 2: Invalid JSON schema")
    invalid_schema = {"not_a_valid": "schema structure"}

    with tempfile.NamedTemporaryFile(
        mode="w", suffix=".json", delete=False
    ) as temp_file:
        json.dump(invalid_schema, temp_file)
        temp_path = Path(temp_file.name)

    with tempfile.NamedTemporaryFile(
        mode="w", suffix=".py", delete=False
    ) as output_file:
        output_path = Path(output_file.name)

    try:
        generator.generate_from_schema(temp_path, output_path)
        print("   ⚠️  Expected this to fail, but it succeeded")
    except Exception as e:
        print(f"   ✅ Correctly caught error with invalid schema: {type(e).__name__}")
    finally:
        temp_path.unlink(missing_ok=True)
        output_path.unlink(missing_ok=True)

    print()
    print("✅ Error handling examples completed!\n")


def example_5_real_world_usage():
    """Show how to use the library in real-world scenarios."""
    print("🔹 Example 5: Real-World Usage Patterns")
    print("=" * 50)

    print("📋 Common usage patterns:")
    print("   1. Import generated models:")
    print("      from pydantic_generated_models import Claim, Workflow")
    print()
    print("   2. Generate models for your project:")
    print("      poetry run generate-pydantic-models")
    print()
    print("   3. Use in API validation:")
    print("      @app.post('/claims/')")
    print("      def create_claim(claim: Claim) -> dict:")
    print("          return claim.model_dump()")
    print()
    print("   4. Use for configuration:")
    print("      config_data = json.load(config_file)")
    print("      config = MyConfigModel(**config_data)")
    print()
    print("✅ Real-world usage examples completed!\n")


def main():
    """Run all examples."""
    print("🚀 Library AI Pydantic Model Generator - Comprehensive Examples")
    print("=" * 70)
    print()

    # Run all examples
    example_1_basic_generation()
    example_2_batch_generation()
    example_3_model_validation()
    example_4_error_handling()
    example_5_real_world_usage()

    print("🎉 All examples completed successfully!")
    print()
    print("💡 Next steps:")
    print(
        "   - Run 'poetry run generate-pydantic-models' to generate models "
        "for this library"
    )
    print("   - Check the pydantic_generated_models/ directory for the results")
    print("   - Import and use the models in your projects")


if __name__ == "__main__":
    main()
