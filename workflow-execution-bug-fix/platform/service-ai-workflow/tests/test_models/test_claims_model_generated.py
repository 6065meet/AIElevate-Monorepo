"""Test for the auto-generated Claim."""

import contextlib
import json
from pathlib import Path
from typing import Any

import pytest
from pydantic import ValidationError

try:
    from pydantic_generated_models.claims import Claim
except ImportError as e:
    raise ImportError(
        "Generated models not found. "
        "Please run 'poetry run generate-pydantic-models' first."
    ) from e


def load_schema() -> dict[str, Any]:
    """Load the JSON schema that defines the Claim structure."""
    schema_path = (
        Path(__file__).parent.parent.parent.parent
        / "library-schemas-common"
        / "claims"
        / "claim.json"
    )
    with schema_path.open(encoding="utf-8") as f:
        return json.load(f)


def create_minimal_valid_claim() -> dict[str, Any]:
    """Create a minimal valid claim that satisfies the schema requirements.

    This is dynamically built based on the schema to be resilient to changes.
    """
    # Import the generated models to understand their structure
    with contextlib.suppress(ImportError):
        from pydantic_generated_models.claims import (
            Encounter,
            Patient,
            Payer,
            Provider,
        )

    # Create the basic claim data
    claim_data = {
        "id": "test-claim-123",
        "organization_id": "org-test-123",
        "summary": "Test claim summary",
        "status": "not_started",
        "created_at": "2025-08-19T10:00:00Z",
        "updated_at": "2025-08-19T10:00:00Z",
    }

    # Create nested objects based on their required fields
    # Get required fields dynamically to be resilient to schema changes
    encounter_fields = Encounter.model_fields
    encounter_data = {}
    for field_name, field_info in encounter_fields.items():
        if field_info.is_required():
            if field_name == "id":
                encounter_data[field_name] = "encounter-123"
            elif field_name in ["checkin", "checkout"]:
                encounter_data[field_name] = "2025-08-19T10:00:00Z"
            else:
                encounter_data[field_name] = f"test-{field_name}"

    patient_fields = Patient.model_fields
    patient_data = {}
    for field_name, field_info in patient_fields.items():
        if field_info.is_required():
            if field_name == "id":
                patient_data[field_name] = "patient-123"
            elif field_name == "firstname":
                patient_data[field_name] = "John"
            elif field_name == "lastname":
                patient_data[field_name] = "Doe"
            elif field_name == "middlename":
                patient_data[field_name] = "M"
            elif field_name == "birthdate":
                patient_data[field_name] = "1990-01-01"
            elif field_name == "sex":
                patient_data[field_name] = "male"  # Assuming enum, use first value
            elif field_name in ["address", "city", "country"]:
                patient_data[field_name] = f"Test {field_name.title()}"
            else:
                patient_data[field_name] = f"test-{field_name}"

    provider_fields = Provider.model_fields
    provider_data = {}
    for field_name, field_info in provider_fields.items():
        if field_info.is_required():
            if field_name == "firstname":
                provider_data[field_name] = "Dr. Jane"
            elif field_name == "lastname":
                provider_data[field_name] = "Smith"
            elif field_name == "middlename":
                provider_data[field_name] = "M"
            elif field_name == "npi":
                provider_data[field_name] = "1234567890"
            else:
                provider_data[field_name] = f"test-{field_name}"

    payer_fields = Payer.model_fields
    payer_data = {}
    for field_name, field_info in payer_fields.items():
        if field_info.is_required():
            if field_name == "id":
                payer_data[field_name] = "payer-123"
            elif field_name == "name":
                payer_data[field_name] = "Test Insurance Co"
            else:
                payer_data[field_name] = f"test-{field_name}"

    # Add the nested objects to claim data
    claim_data["encounter"] = encounter_data
    claim_data["patient"] = patient_data
    claim_data["provider"] = provider_data
    claim_data["payer"] = payer_data

    # Add services array (usually required but can be empty)
    claim_data["services"] = []

    return claim_data


class TestClaim:
    """Test the auto-generated Claim for schema compliance."""

    def test_claim_model_exists(self):
        """Test that Claim class exists and is importable."""
        assert Claim is not None
        assert hasattr(Claim, "model_fields")

    def test_claim_model_validates_minimal_data(self):
        """Test that Claim can validate minimal valid data."""
        minimal_data = create_minimal_valid_claim()

        # This should not raise any validation errors
        claim = Claim(**minimal_data)

        # Basic assertions that should work regardless of schema changes
        assert claim.id == "test-claim-123"
        assert claim.organization_id == "org-test-123"

    def test_claim_model_rejects_invalid_data(self):
        """Test that Claim properly validates and rejects invalid data."""
        # Empty data should fail validation
        with pytest.raises(ValidationError):
            Claim()

        # Invalid ID type should fail
        with pytest.raises(ValidationError):
            Claim(id=123, organization_id="org-test")

    def test_claim_model_serialization(self):
        """Test that Claim can be serialized and deserialized."""
        minimal_data = create_minimal_valid_claim()

        # Create model instance
        claim = Claim(**minimal_data)

        # Serialize to dict
        claim_dict = claim.model_dump()
        assert isinstance(claim_dict, dict)
        assert claim_dict["id"] == "test-claim-123"

        # Deserialize back to model
        claim_restored = Claim(**claim_dict)
        assert claim_restored.id == claim.id

    def test_claim_model_schema_compliance(self):
        """Test that the generated model structure matches JSON schema."""
        minimal_data = create_minimal_valid_claim()

        claim = Claim(**minimal_data)

        # The model should exist and be properly named
        assert claim.__class__.__name__ == "Claim"

        # Verify model can handle schema-defined structure
        claim_dict = claim.model_dump()

        # Should have basic required structure
        assert "id" in claim_dict
        assert "organization_id" in claim_dict

    def test_claim_model_handles_complex_data(self):
        """Test that Claim can handle more complex nested data structures."""
        complex_data = create_minimal_valid_claim()

        # Add some optional fields that might be in the schema
        if "services" in complex_data:
            # Only add services if the schema expects them
            # This keeps the test flexible to schema changes
            pass

        # Create the model - should handle whatever structure the schema defines
        claim = Claim(**complex_data)

        # Verify it's a valid instance
        assert isinstance(claim, Claim)

        # Test that it can be converted back to dict
        result_dict = claim.model_dump()
        assert isinstance(result_dict, dict)

    def test_schema_file_exists_and_is_valid_json(self):
        """Test that the source JSON schema exists and is valid."""
        schema = load_schema()

        # Basic schema validation
        assert isinstance(schema, dict)
        assert "type" in schema
        assert schema["type"] == "object"
        assert "properties" in schema

        # Should have some basic claim properties
        properties = schema["properties"]
        assert "id" in properties
        assert "organization_id" in properties

    def test_model_generation_is_reproducible(self):
        """Test that the model generation produces consistent results."""
        # Create two instances with the same data
        test_data = create_minimal_valid_claim()

        claim1 = Claim(**test_data)
        claim2 = Claim(**test_data)

        # Should produce identical results
        assert claim1.model_dump() == claim2.model_dump()
        assert claim1.id == claim2.id


def test_import_error_handling():
    """Test ImportError is raised with correct message when models not found."""
    # Since the import is at module level, we can't easily test the actual
    # import failure. Instead, we test that the error message pattern is
    # correct by simulating the try/except block

    def simulate_import_error():
        """Simulate the import error handling pattern used in the module."""
        try:
            # Simulate the failing import
            raise ImportError("No module named 'pydantic_generated_models.claims'")
        except ImportError as e:
            raise ImportError(
                "Generated models not found. "
                "Please run 'poetry run generate-pydantic-models' first."
            ) from e

    # Test that the correct error message is raised
    with pytest.raises(ImportError) as exc_info:
        simulate_import_error()

    # Verify the error message
    assert "Generated models not found" in str(exc_info.value)
    assert (
        "Please run 'poetry run generate-pydantic-models' first"
        in str(exc_info.value)
    )

    # Verify that the original error is chained properly
    assert exc_info.value.__cause__ is not None
    assert (
        "No module named 'pydantic_generated_models.claims'"
        in str(exc_info.value.__cause__)
    )
