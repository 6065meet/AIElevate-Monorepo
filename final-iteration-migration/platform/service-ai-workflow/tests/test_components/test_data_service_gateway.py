"""Tests for data service gateway components."""

from unittest.mock import AsyncMock, patch

import pytest
from pydantic import BaseModel
from pydantic_generated_models.contract_standard_charge import (
    CodeType,
    ContractStandardCharge,
    Methodology,
    PlanType,
    Setting,
)

from app.components.gateways.data_service import (
    DataServicePydanticBulkUpdater,
    DataServicePydanticReader,
    DataServicePydanticUpdater,
)


@pytest.fixture
def sample_charge():
    """Provide a sample ContractStandardCharge for testing."""
    return ContractStandardCharge(
        id="charge-123",
        contract_id="contract-456",
        payer_id="payer-789",
        code="99213",
        code_type=CodeType.cpt,
        description="Office visit",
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
def mock_es_search_response(sample_charge):
    """Provide a mock Elasticsearch search response."""
    return {
        "hits": {
            "hits": [
                {
                    "_id": "charge-123",
                    "_source": sample_charge.model_dump(mode="json"),
                }
            ]
        }
    }


@pytest.fixture
def mock_es_bulk_response():
    """Provide a mock Elasticsearch bulk update response."""
    return {
        "items": [
            {
                "index": {
                    "_id": "charge-123",
                    "status": 201,
                    "result": "created",
                }
            }
        ]
    }


class TestDataServicePydanticReader:
    """Test the DataServicePydanticReader component."""

    def test_initialization(self):
        """Test DataServicePydanticReader initialization."""
        reader = DataServicePydanticReader(
            index="test_index",
            model_class=ContractStandardCharge,
        )
        assert reader.index == "test_index"
        assert reader.model_class == ContractStandardCharge

    def test_run_raises_not_implemented(self):
        """Test that synchronous run raises NotImplementedError."""
        reader = DataServicePydanticReader(
            index="test_index",
            model_class=ContractStandardCharge,
        )
        with pytest.raises(NotImplementedError, match="Use run_async"):
            reader.run(query={})

    @pytest.mark.asyncio
    async def test_run_async_empty_results(self):
        """Test run_async with empty search results."""
        reader = DataServicePydanticReader(
            index="test_index",
            model_class=ContractStandardCharge,
        )

        with patch(
            "app.components.gateways.data_service.DataServiceClient"
        ) as mock_client_class:
            mock_client = AsyncMock()
            mock_client.search_docs = AsyncMock(return_value={"hits": {"hits": []}})
            mock_client.close = AsyncMock()
            mock_client_class.return_value = mock_client

            result = await reader.run_async(query={"match_all": {}})

            assert "results" in result
            assert result["results"] == []
            mock_client.search_docs.assert_awaited_once()
            mock_client.close.assert_awaited_once()

    @pytest.mark.asyncio
    async def test_run_async_with_results(self, mock_es_search_response, sample_charge):
        """Test run_async with search results."""
        reader = DataServicePydanticReader(
            index="test_index",
            model_class=ContractStandardCharge,
        )

        with patch(
            "app.components.gateways.data_service.DataServiceClient"
        ) as mock_client_class:
            mock_client = AsyncMock()
            mock_client.search_docs = AsyncMock(return_value=mock_es_search_response)
            mock_client.close = AsyncMock()
            mock_client_class.return_value = mock_client

            result = await reader.run_async(query={"match_all": {}})

            assert "results" in result
            assert len(result["results"]) == 1
            assert isinstance(result["results"][0], ContractStandardCharge)
            assert result["results"][0].id == "charge-123"
            assert result["results"][0].code == "99213"

    @pytest.mark.asyncio
    async def test_run_async_passes_correct_query(self):
        """Test run_async passes the correct query to Elasticsearch."""
        reader = DataServicePydanticReader(
            index="test_index",
            model_class=ContractStandardCharge,
        )

        test_query = {"query": {"term": {"contract_id": "contract-456"}}}

        with patch(
            "app.components.gateways.data_service.DataServiceClient"
        ) as mock_client_class:
            mock_client = AsyncMock()
            mock_client.search_docs = AsyncMock(return_value={"hits": {"hits": []}})
            mock_client.close = AsyncMock()
            mock_client_class.return_value = mock_client

            await reader.run_async(query=test_query)

            mock_client.search_docs.assert_awaited_once_with(
                index="test_index", query_body=test_query
            )

    @pytest.mark.asyncio
    async def test_run_async_handles_malformed_documents(self):
        """Test run_async handles documents that don't match the schema."""
        reader = DataServicePydanticReader(
            index="test_index",
            model_class=ContractStandardCharge,
        )

        # Response with invalid data
        invalid_response = {
            "hits": {
                "hits": [
                    {"_id": "1", "_source": {"invalid": "data"}},
                    {"_id": "2", "_source": {"also_invalid": "data"}},
                ]
            }
        }

        with patch(
            "app.components.gateways.data_service.DataServiceClient"
        ) as mock_client_class:
            mock_client = AsyncMock()
            mock_client.search_docs = AsyncMock(return_value=invalid_response)
            mock_client.close = AsyncMock()
            mock_client_class.return_value = mock_client

            result = await reader.run_async(query={"match_all": {}})

            # Should skip invalid documents
            assert "results" in result
            assert result["results"] == []

    @pytest.mark.asyncio
    async def test_run_async_handles_search_errors(self):
        """Test run_async handles Elasticsearch search errors."""
        reader = DataServicePydanticReader(
            index="test_index",
            model_class=ContractStandardCharge,
        )

        with patch(
            "app.components.gateways.data_service.DataServiceClient"
        ) as mock_client_class:
            mock_client = AsyncMock()
            mock_client.search_docs = AsyncMock(side_effect=Exception("Search failed"))
            mock_client.close = AsyncMock()
            mock_client_class.return_value = mock_client

            with pytest.raises(RuntimeError, match="Failed to read documents"):
                await reader.run_async(query={"match_all": {}})

            # Should still close the client
            mock_client.close.assert_awaited_once()

    @pytest.mark.asyncio
    async def test_run_async_closes_client_on_success(self):
        """Test run_async closes client connection after successful operation."""
        reader = DataServicePydanticReader(
            index="test_index",
            model_class=ContractStandardCharge,
        )

        with patch(
            "app.components.gateways.data_service.DataServiceClient"
        ) as mock_client_class:
            mock_client = AsyncMock()
            mock_client.search_docs = AsyncMock(return_value={"hits": {"hits": []}})
            mock_client.close = AsyncMock()
            mock_client_class.return_value = mock_client

            await reader.run_async(query={})

            mock_client.close.assert_awaited_once()


class TestDataServicePydanticBulkUpdater:
    """Test the DataServicePydanticBulkUpdater component."""

    def test_initialization(self):
        """Test DataServicePydanticBulkUpdater initialization."""
        writer = DataServicePydanticBulkUpdater(index="test_index")
        assert writer.index == "test_index"

    def test_run_raises_not_implemented(self):
        """Test that synchronous run raises NotImplementedError."""
        writer = DataServicePydanticBulkUpdater(index="test_index")
        with pytest.raises(NotImplementedError, match="Use run_async"):
            writer.run(entities=[])

    @pytest.mark.asyncio
    async def test_run_async_empty_entities(self):
        """Test run_async with empty entities list."""
        writer = DataServicePydanticBulkUpdater(index="test_index")
        result = await writer.run_async(entities=[])

        assert result == {"success": [], "failed": []}

    @pytest.mark.asyncio
    async def test_run_async_single_entity(self, sample_charge, mock_es_bulk_response):
        """Test run_async with a single entity."""
        writer = DataServicePydanticBulkUpdater(index="test_index")

        with patch(
            "app.components.gateways.data_service.DataServiceClient"
        ) as mock_client_class:
            mock_client = AsyncMock()
            mock_client.bulk_update_documents = AsyncMock(
                return_value=mock_es_bulk_response
            )
            mock_client.close = AsyncMock()
            mock_client_class.return_value = mock_client

            result = await writer.run_async(entities=[sample_charge])

            assert "success" in result
            assert len(result["success"]) == 1
            assert result["success"][0] == sample_charge
            assert "failed" not in result
            mock_client.bulk_update_documents.assert_awaited_once()
            mock_client.close.assert_awaited_once()

    @pytest.mark.asyncio
    async def test_run_async_multiple_entities(self, sample_charge):
        """Test run_async with multiple entities."""
        charge2 = ContractStandardCharge(
            id="charge-456",
            contract_id="contract-789",
            payer_id="payer-123",
            code="99214",
            code_type=CodeType.cpt,
            description="Complex visit",
            setting=Setting.outpatient,
            plan_type=PlanType.ppo,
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

        bulk_response = {
            "items": [
                {"index": {"_id": "charge-123", "status": 201}},
                {"index": {"_id": "charge-456", "status": 201}},
            ]
        }

        writer = DataServicePydanticBulkUpdater(index="test_index")

        with patch(
            "app.components.gateways.data_service.DataServiceClient"
        ) as mock_client_class:
            mock_client = AsyncMock()
            mock_client.bulk_update_documents = AsyncMock(return_value=bulk_response)
            mock_client.close = AsyncMock()
            mock_client_class.return_value = mock_client

            result = await writer.run_async(entities=[sample_charge, charge2])

            assert "success" in result
            assert len(result["success"]) == 2
            assert "failed" not in result

    @pytest.mark.asyncio
    async def test_run_async_handles_partial_failures(self, sample_charge):
        """Test run_async handles partial failures in bulk operation."""
        charge2 = ContractStandardCharge(
            id="charge-456",
            contract_id="contract-789",
            payer_id="payer-123",
            code="99214",
            code_type=CodeType.cpt,
            description="Complex visit",
            setting=Setting.outpatient,
            plan_type=PlanType.ppo,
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

        # First succeeds, second fails
        bulk_response = {
            "items": [
                {"index": {"_id": "charge-123", "status": 201}},
                {
                    "index": {
                        "_id": "charge-456",
                        "status": 400,
                        "error": "validation error",
                    }
                },
            ]
        }

        writer = DataServicePydanticBulkUpdater(index="test_index")

        with patch(
            "app.components.gateways.data_service.DataServiceClient"
        ) as mock_client_class:
            mock_client = AsyncMock()
            mock_client.bulk_update_documents = AsyncMock(return_value=bulk_response)
            mock_client.close = AsyncMock()
            mock_client_class.return_value = mock_client

            result = await writer.run_async(entities=[sample_charge, charge2])

            assert "success" in result
            assert len(result["success"]) == 1
            assert result["success"][0] == sample_charge

            assert "failed" in result
            assert len(result["failed"]) == 1
            assert result["failed"][0] == charge2

    @pytest.mark.asyncio
    async def test_run_async_converts_entities_to_json_mode(self, sample_charge):
        """Test converting using JSON mode for proper enum serialization."""
        writer = DataServicePydanticBulkUpdater(index="test_index")

        with patch(
            "app.components.gateways.data_service.DataServiceClient"
        ) as mock_client_class:
            mock_client = AsyncMock()
            mock_client.bulk_update_documents = AsyncMock(return_value={"items": []})
            mock_client.close = AsyncMock()
            mock_client_class.return_value = mock_client

            await writer.run_async(entities=[sample_charge])

            # Verify the document was serialized correctly
            call_args = mock_client.bulk_update_documents.call_args
            documents = call_args[1]["documents"]

            assert len(documents) == 1
            assert documents[0]["_id"] == "charge-123"
            assert (
                documents[0]["body"]["code_type"] == "CPT"
            )  # Enum serialized as value

    @pytest.mark.asyncio
    async def test_run_async_generates_id_if_missing(self):
        """Test run_async generates UUID if entity has no ID."""

        # Create entity without ID
        class SimpleModel(BaseModel):
            name: str

        entity = SimpleModel(name="test")
        writer = DataServicePydanticBulkUpdater(index="test_index")

        with patch(
            "app.components.gateways.data_service.DataServiceClient"
        ) as mock_client_class:
            mock_client = AsyncMock()
            mock_client.bulk_update_documents = AsyncMock(return_value={"items": []})
            mock_client.close = AsyncMock()
            mock_client_class.return_value = mock_client

            await writer.run_async(entities=[entity])

            # Verify a UUID was generated
            call_args = mock_client.bulk_update_documents.call_args
            documents = call_args[1]["documents"]

            assert len(documents) == 1
            assert "_id" in documents[0]
            assert documents[0]["_id"]  # Should have some value

    @pytest.mark.asyncio
    async def test_run_async_handles_bulk_errors(self, sample_charge):
        """Test run_async handles bulk operation errors."""
        writer = DataServicePydanticBulkUpdater(index="test_index")

        with patch(
            "app.components.gateways.data_service.DataServiceClient"
        ) as mock_client_class:
            mock_client = AsyncMock()
            mock_client.bulk_update_documents = AsyncMock(
                side_effect=Exception("Bulk operation failed")
            )
            mock_client.close = AsyncMock()
            mock_client_class.return_value = mock_client

            with pytest.raises(RuntimeError, match="Failed to update"):
                await writer.run_async(entities=[sample_charge])

            # Should still close the client
            mock_client.close.assert_awaited_once()

    @pytest.mark.asyncio
    async def test_run_async_closes_client_on_success(self, sample_charge):
        """Test run_async closes client connection after successful operation."""
        writer = DataServicePydanticBulkUpdater(index="test_index")

        with patch(
            "app.components.gateways.data_service.DataServiceClient"
        ) as mock_client_class:
            mock_client = AsyncMock()
            mock_client.bulk_update_documents = AsyncMock(return_value={"items": []})
            mock_client.close = AsyncMock()
            mock_client_class.return_value = mock_client

            await writer.run_async(entities=[sample_charge])

            mock_client.close.assert_awaited_once()

    @pytest.mark.asyncio
    async def test_run_async_assumes_success_without_detailed_response(
        self, sample_charge
    ):
        """Test run_async assumes success when bulk response has no items."""
        writer = DataServicePydanticBulkUpdater(index="test_index")

        with patch(
            "app.components.gateways.data_service.DataServiceClient"
        ) as mock_client_class:
            mock_client = AsyncMock()
            # Response without items field
            mock_client.bulk_update_documents = AsyncMock(return_value={})
            mock_client.close = AsyncMock()
            mock_client_class.return_value = mock_client

            result = await writer.run_async(entities=[sample_charge])

            # Should assume all succeeded
            assert "success" in result
            assert len(result["success"]) == 1
            assert "failed" not in result


class TestDataServicePydanticUpdater:
    """Test the DataServicePydanticUpdater component."""

    def test_run_raises_not_implemented(self, sample_charge):
        """Test that synchronous run raises NotImplementedError."""
        updater = DataServicePydanticUpdater(index="test_index")
        with pytest.raises(NotImplementedError, match="Use run_async"):
            updater.run(id="charge-123", entity=sample_charge)

    @pytest.mark.asyncio
    async def test_run_async_with_none_entity(self):
        """Test run_async with None entity returns empty dict."""
        updater = DataServicePydanticUpdater(index="test_index")
        result = await updater.run_async(id="test-id", entity=None)  # type: ignore
        assert result == {}

    @pytest.mark.asyncio
    async def test_run_async_updates_single_entity(self, sample_charge):
        """Test run_async successfully updates a single entity."""
        updater = DataServicePydanticUpdater(index="test_index")

        with patch(
            "app.components.gateways.data_service.DataServiceClient"
        ) as mock_client_class:
            mock_client = AsyncMock()
            mock_client.update_document = AsyncMock()
            mock_client.close = AsyncMock()
            mock_client_class.return_value = mock_client

            result = await updater.run_async(id="charge-123", entity=sample_charge)

            assert "entity" in result
            assert result["entity"] == sample_charge

            # Verify update_document was called with correct parameters
            mock_client.update_document.assert_awaited_once()
            call_args = mock_client.update_document.call_args
            assert call_args[1]["index"] == "test_index"
            assert call_args[1]["doc_id"] == "charge-123"
            assert "document_body" in call_args[1]

            # Verify client was closed
            mock_client.close.assert_awaited_once()

    @pytest.mark.asyncio
    async def test_run_async_serializes_entity_with_json_mode(self, sample_charge):
        """Test run_async serializes entity using JSON mode for proper enum handling."""
        updater = DataServicePydanticUpdater(index="test_index")

        with patch(
            "app.components.gateways.data_service.DataServiceClient"
        ) as mock_client_class:
            mock_client = AsyncMock()
            mock_client.update_document = AsyncMock()
            mock_client.close = AsyncMock()
            mock_client_class.return_value = mock_client

            await updater.run_async(id="charge-123", entity=sample_charge)

            # Verify the document was serialized correctly
            call_args = mock_client.update_document.call_args
            document_body = call_args[1]["document_body"]

            assert document_body["id"] == "charge-123"
            assert "code_type" in document_body  # Enum serialized
            assert "setting" in document_body  # Enum serialized
            assert "plan_type" in document_body  # Enum serialized

    @pytest.mark.asyncio
    async def test_run_async_raises_error_on_no_id(self):
        """Test run_async raises an error when id is None and entity has no ID field."""

        class SimpleModel(BaseModel):
            name: str

        entity = SimpleModel(name="test")
        updater = DataServicePydanticUpdater(index="test_index")

        with (
            patch(
                "app.components.gateways.data_service.DataServiceClient"
            ) as mock_client_class,
            pytest.raises(
                RuntimeError, match="Failed to update document in Elasticsearch"
            ),
        ):
            mock_client = AsyncMock()
            mock_client.update_document = AsyncMock()
            mock_client.close = AsyncMock()
            mock_client_class.return_value = mock_client

            await updater.run_async(id=None, entity=entity)

    @pytest.mark.asyncio
    async def test_run_async_uses_existing_entity_id(self, sample_charge):
        """Test run_async uses the entity's existing ID."""

        class SimpleModel(BaseModel):
            id: str
            name: str

        entity = SimpleModel(id="simple-id-123", name="test")
        updater = DataServicePydanticUpdater(index="test_index")

        with patch(
            "app.components.gateways.data_service.DataServiceClient"
        ) as mock_client_class:
            mock_client = AsyncMock()
            mock_client.update_document = AsyncMock()
            mock_client.close = AsyncMock()
            mock_client_class.return_value = mock_client

            await updater.run_async(id=None, entity=entity)

            call_args = mock_client.update_document.call_args
            assert call_args[1]["doc_id"] == "simple-id-123"

    @pytest.mark.asyncio
    async def test_run_async_handles_update_errors(self, sample_charge):
        """Test run_async handles update operation errors."""
        updater = DataServicePydanticUpdater(index="test_index")

        with patch(
            "app.components.gateways.data_service.DataServiceClient"
        ) as mock_client_class:
            mock_client = AsyncMock()
            mock_client.update_document = AsyncMock(
                side_effect=Exception("Update operation failed")
            )
            mock_client.close = AsyncMock()
            mock_client_class.return_value = mock_client

            with pytest.raises(
                RuntimeError, match="Failed to update document in Elasticsearch"
            ):
                await updater.run_async(id="charge-123", entity=sample_charge)

            # Should still close the client
            mock_client.close.assert_awaited_once()

    @pytest.mark.asyncio
    async def test_run_async_closes_client_on_success(self, sample_charge):
        """Test run_async closes client connection after successful operation."""
        updater = DataServicePydanticUpdater(index="test_index")

        with patch(
            "app.components.gateways.data_service.DataServiceClient"
        ) as mock_client_class:
            mock_client = AsyncMock()
            mock_client.update_document = AsyncMock()
            mock_client.close = AsyncMock()
            mock_client_class.return_value = mock_client

            await updater.run_async(id="charge-123", entity=sample_charge)

            mock_client.close.assert_awaited_once()

    @pytest.mark.asyncio
    async def test_run_async_closes_client_on_failure(self, sample_charge):
        """Test run_async closes client connection even after failure."""
        updater = DataServicePydanticUpdater(index="test_index")

        with patch(
            "app.components.gateways.data_service.DataServiceClient"
        ) as mock_client_class:
            mock_client = AsyncMock()
            mock_client.update_document = AsyncMock(
                side_effect=Exception("Update failed")
            )
            mock_client.close = AsyncMock()
            mock_client_class.return_value = mock_client

            with pytest.raises(RuntimeError):
                await updater.run_async(id="charge-123", entity=sample_charge)

            # Client should still be closed in finally block
            mock_client.close.assert_awaited_once()

    @pytest.mark.asyncio
    async def test_run_async_returns_original_entity(self, sample_charge):
        """Test run_async returns the original entity object on success."""
        updater = DataServicePydanticUpdater(index="test_index")

        with patch(
            "app.components.gateways.data_service.DataServiceClient"
        ) as mock_client_class:
            mock_client = AsyncMock()
            mock_client.update_document = AsyncMock()
            mock_client.close = AsyncMock()
            mock_client_class.return_value = mock_client

            result = await updater.run_async(id="charge-123", entity=sample_charge)

            # Should return the exact same object reference
            assert result["entity"] is sample_charge

    @pytest.mark.asyncio
    async def test_run_async_with_partial_entity_fields(self):
        """Test run_async with entity that has only status field set."""
        from pydantic_generated_models.truepay_contract import Status, TruepayContract

        # Create a partial entity using model_construct
        # (like the status update use case)
        partial_entity = TruepayContract.model_construct(
            id="contract-123", status=Status.draft
        )

        updater = DataServicePydanticUpdater(index="contracts")

        with patch(
            "app.components.gateways.data_service.DataServiceClient"
        ) as mock_client_class:
            mock_client = AsyncMock()
            mock_client.update_document = AsyncMock()
            mock_client.close = AsyncMock()
            mock_client_class.return_value = mock_client

            result = await updater.run_async(id="contract-123", entity=partial_entity)

            # Verify update was called
            mock_client.update_document.assert_awaited_once()
            call_args = mock_client.update_document.call_args

            # Verify correct index and doc_id
            assert call_args[1]["index"] == "contracts"
            assert call_args[1]["doc_id"] == "contract-123"

            # Verify the document body was serialized
            document_body = call_args[1]["document_body"]
            assert document_body["id"] == "contract-123"
            assert "status" in document_body  # Status enum serialized

            # Verify the entity is returned
            assert result["entity"] == partial_entity
