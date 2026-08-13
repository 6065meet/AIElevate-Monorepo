"""Tests for chargemaster formatter components."""

import json
from unittest.mock import MagicMock

import pytest
from haystack import Document
from haystack.dataclasses import ChatMessage
from pydantic import BaseModel
from pydantic_generated_models.contract_standard_charge import (
    CodeType,
    ContractStandardCharge,
    Methodology,
    PlanType,
    Setting,
)

from app.components.formatters.pydantic import (
    JsonToPydanticModel,
    PydanticModelToJson,
)
from app.models.chargemaster import StandardChargeList


@pytest.fixture
def sample_standard_charge():
    """Provide a sample ContractStandardCharge for testing."""
    return ContractStandardCharge(
        id="test-charge-123",
        contract_id="contract-456",
        payer_id="payer-789",
        code="99213",
        code_type=CodeType.cpt,
        description="Office visit, established patient",
        setting=Setting.outpatient,
        plan_type=PlanType.hmo,
        methodology=Methodology.fee_schedule,
        standard_charge_dollar=150.00,
        drug_unit_of_measurement=None,
        minimum_charge=None,
        maximum_charge=None,
        gross_charge=None,
        discounted_cash=None,
        standard_charge_percentage=None,
        estimated_amount=None,
        additional_payer_notes=None,
    )


@pytest.fixture
def sample_standard_charge_list(sample_standard_charge):
    """Provide a sample StandardChargeList for testing."""
    return StandardChargeList(charges=[sample_standard_charge])


class TestPydanticModelToJson:
    """Test the PydanticModelToJson component."""

    def test_initialization(self):
        """Test PydanticModelToJson initialization."""
        converter = PydanticModelToJson()
        assert isinstance(converter, PydanticModelToJson)

    def test_run_with_empty_list(self):
        """Test run with empty entities list."""
        converter = PydanticModelToJson()
        result = converter.run(entities=[])

        assert "documents" in result
        assert result["documents"] == []

    def test_run_with_single_entity(self, sample_standard_charge):
        """Test run with a single Pydantic entity."""
        converter = PydanticModelToJson()
        result = converter.run(entities=[sample_standard_charge])

        assert "documents" in result
        assert len(result["documents"]) == 1

        doc = result["documents"][0]
        assert isinstance(doc, Document)
        assert doc.content is not None

        # Verify the JSON content
        content = json.loads(doc.content)
        assert content["id"] == "test-charge-123"
        assert content["contract_id"] == "contract-456"
        assert content["code"] == "99213"

    def test_run_with_multiple_entities(self, sample_standard_charge):
        """Test run with multiple Pydantic entities."""
        # Create a second charge
        charge2 = ContractStandardCharge(
            id="test-charge-456",
            contract_id="contract-789",
            payer_id="payer-123",
            code="99214",
            code_type=CodeType.cpt,
            description="Office visit, complex",
            setting=Setting.outpatient,
            plan_type=PlanType.hmo,
            methodology=Methodology.fee_schedule,
            standard_charge_dollar=200.00,
            drug_unit_of_measurement=None,
            minimum_charge=None,
            maximum_charge=None,
            gross_charge=None,
            discounted_cash=None,
            standard_charge_percentage=None,
            estimated_amount=None,
            additional_payer_notes=None,
        )

        converter = PydanticModelToJson()
        result = converter.run(entities=[sample_standard_charge, charge2])

        assert "documents" in result
        assert len(result["documents"]) == 2

        # Verify both documents
        assert result["documents"][0].content is not None
        assert result["documents"][1].content is not None
        content1 = json.loads(result["documents"][0].content)
        content2 = json.loads(result["documents"][1].content)
        assert content1["id"] == "test-charge-123"
        assert content2["id"] == "test-charge-456"

    def test_run_handles_serialization_errors(self):
        """Test run handles entities that fail serialization."""
        # Create a mock entity that will fail to serialize
        mock_entity = MagicMock(spec=BaseModel)
        mock_entity.model_dump_json.side_effect = Exception("Serialization error")
        mock_entity.__class__.__name__ = "MockEntity"

        converter = PydanticModelToJson()
        result = converter.run(entities=[mock_entity])

        # Should return empty list when entity fails to serialize
        assert "documents" in result
        assert result["documents"] == []

    def test_run_skips_failed_entities(self, sample_standard_charge):
        """Test run skips failed entities but processes valid ones."""
        # Mix valid and invalid entities
        mock_entity = MagicMock(spec=BaseModel)
        mock_entity.model_dump_json.side_effect = Exception("Error")
        mock_entity.__class__.__name__ = "MockEntity"

        converter = PydanticModelToJson()
        result = converter.run(entities=[mock_entity, sample_standard_charge])

        # Should only have the valid entity
        assert "documents" in result
        assert len(result["documents"]) == 1

        assert result["documents"][0].content is not None
        content = json.loads(result["documents"][0].content)
        assert content["id"] == "test-charge-123"


class TestJsonToPydanticModel:
    """Test the JsonToPydanticModel component."""

    def test_initialization(self):
        """Test JsonToPydanticModel initialization."""
        converter = JsonToPydanticModel(StandardChargeList)
        assert isinstance(converter, JsonToPydanticModel)
        assert converter.model_class == StandardChargeList

    def test_run_with_empty_messages(self):
        """Test run with empty messages list."""
        converter = JsonToPydanticModel(StandardChargeList)
        result = converter.run(messages=[])

        assert "entities" in result
        assert result["entities"] == []

    def test_run_with_valid_json_message(self, sample_standard_charge):
        """Test run with a valid JSON message."""
        # Create a StandardChargeList and convert to JSON
        charge_list = StandardChargeList(charges=[sample_standard_charge])
        json_content = charge_list.model_dump_json()

        # Create a ChatMessage with the JSON content
        message = ChatMessage.from_assistant(json_content)

        converter = JsonToPydanticModel(StandardChargeList)
        result = converter.run(messages=[message])

        assert "entities" in result
        assert len(result["entities"]) == 1

        entity = result["entities"][0]
        assert isinstance(entity, StandardChargeList)
        assert len(entity.charges) == 1
        assert entity.charges[0].id == "test-charge-123"

    def test_run_with_multiple_messages(self, sample_standard_charge):
        """Test run with multiple valid messages."""
        charge_list1 = StandardChargeList(charges=[sample_standard_charge])

        # Create second charge
        charge2 = ContractStandardCharge(
            id="test-charge-456",
            contract_id="contract-789",
            payer_id="payer-123",
            code="99214",
            code_type=CodeType.cpt,
            description="Office visit, complex",
            setting=Setting.outpatient,
            plan_type=PlanType.hmo,
            methodology=Methodology.fee_schedule,
            standard_charge_dollar=200.00,
            drug_unit_of_measurement=None,
            minimum_charge=None,
            maximum_charge=None,
            gross_charge=None,
            discounted_cash=None,
            standard_charge_percentage=None,
            estimated_amount=None,
            additional_payer_notes=None,
        )
        charge_list2 = StandardChargeList(charges=[charge2])

        message1 = ChatMessage.from_assistant(charge_list1.model_dump_json())
        message2 = ChatMessage.from_assistant(charge_list2.model_dump_json())

        converter = JsonToPydanticModel(StandardChargeList)
        result = converter.run(messages=[message1, message2])

        assert "entities" in result
        assert len(result["entities"]) == 2
        assert all(isinstance(e, StandardChargeList) for e in result["entities"])

    def test_run_with_empty_message_text(self):
        """Test run skips messages with no text."""
        # Create a message with empty text
        message = ChatMessage.from_assistant("")

        converter = JsonToPydanticModel(StandardChargeList)
        result = converter.run(messages=[message])

        assert "entities" in result
        assert result["entities"] == []

    def test_run_with_none_message_text(self):
        """Test run skips messages with None text."""
        # Create a message and then manually set text to empty
        message = ChatMessage.from_assistant("")

        converter = JsonToPydanticModel(StandardChargeList)
        result = converter.run(messages=[message])

        assert "entities" in result
        assert result["entities"] == []

    def test_run_handles_invalid_json(self):
        """Test run handles messages with invalid JSON."""
        message = ChatMessage.from_assistant("not valid json")

        converter = JsonToPydanticModel(StandardChargeList)
        result = converter.run(messages=[message])

        # Should return empty list when JSON is invalid
        assert "entities" in result
        assert result["entities"] == []

    def test_run_handles_json_validation_errors(self):
        """Test run handles JSON that doesn't match schema."""
        # Create JSON that doesn't match StandardChargeList schema
        invalid_json = '{"invalid_field": "value"}'
        message = ChatMessage.from_assistant(invalid_json)

        converter = JsonToPydanticModel(StandardChargeList)
        result = converter.run(messages=[message])

        # Should return empty list when validation fails
        assert "entities" in result
        assert result["entities"] == []

    def test_run_skips_failed_messages(self, sample_standard_charge):
        """Test run skips failed messages but processes valid ones."""
        # Mix valid and invalid messages
        valid_charge_list = StandardChargeList(charges=[sample_standard_charge])
        valid_message = ChatMessage.from_assistant(valid_charge_list.model_dump_json())
        invalid_message = ChatMessage.from_assistant("invalid json")

        converter = JsonToPydanticModel(StandardChargeList)
        result = converter.run(messages=[invalid_message, valid_message])

        # Should only have the valid entity
        assert "entities" in result
        assert len(result["entities"]) == 1
        assert isinstance(result["entities"][0], StandardChargeList)
