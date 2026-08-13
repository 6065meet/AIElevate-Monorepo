"""Tests for chargemaster pipeline."""

import contextlib
import csv
import tempfile
from pathlib import Path
from unittest.mock import AsyncMock, patch

import pytest
from haystack.core.errors import PipelineMaxComponentRuns
from library_ai_data_client.data_service_client import DataServiceUnavailable
from pydantic_generated_models.contract_standard_charge import (
    CodeType,
    ContractStandardCharge,
    Methodology,
    PlanType,
    Setting,
)
from pydantic_generated_models.truepay_contract import Status

from app.models.chargemaster import StandardChargeList
from app.pipelines.chargemaster import ChargemasterPipelineFactory
from app.utils.file import SanitizedFilePath
from tests.helpers.chargemaster import (
    create_pipeline_factory_test_context,
    create_pipeline_test_context,
    create_standard_charge_list,
)


@pytest.fixture
def sample_csv_data():
    """Provide sample CSV data for testing."""
    return [
        ["description", "code", "code type", "Amount"],
        ["QFR, Intraproc. FFR WInterp", "0523T", "CPT", "534.0"],
        ["Insert PM-DL, Complete System", "0795T", "CPT", "2464.8"],
    ]


@pytest.fixture
def sample_documents(sample_csv_data):
    """Provide sample Document instances for testing."""
    csv_rows = sample_csv_data
    return ChargemasterPipelineFactory.map_rows_to_document(
        contract_id="test-contract-123",
        payer_id="test-payer-456",
        payer_name="Test Payer Name 789",
        header=csv_rows[0],
        csv_iter=csv_rows[1:],
    )


@pytest.fixture
def sample_run_payload(sample_csv_data, sample_documents):
    """Provide sample payload for running the pipeline."""
    return {
        "document_cleaner": {"documents": list(sample_documents)},
    }


@pytest.fixture
def temp_csv_file(sample_csv_data):
    """Create a temporary CSV file with sample data."""
    with tempfile.NamedTemporaryFile(mode="w", suffix=".csv", delete=False) as f:
        writer = csv.writer(f)
        writer.writerows(sample_csv_data)
        temp_path = f.name

    yield temp_path

    # Cleanup - file should be deleted by pipeline, but clean up if test fails
    with contextlib.suppress(FileNotFoundError):
        Path(temp_path).unlink()


@pytest.fixture
def mock_standard_charge():
    """Provide a mock ContractStandardCharge instance."""
    return ContractStandardCharge(
        id="test-charge-id",
        contract_id="test-contract-123",
        payer_id="test-payer-456",
        code="0523T",
        code_type=CodeType.cpt,
        description="QFR, Intraproc. FFR WInterp",
        setting=Setting.outpatient,
        plan_type=PlanType.ppo,
        methodology=Methodology.case_rate,
        standard_charge_dollar=534.0,
        drug_unit_of_measurement=None,
        drug_type_of_measurement=None,
        minimum_charge=None,
        maximum_charge=None,
        gross_charge=None,
        discounted_cash=None,
        standard_charge_percentage=None,
        estimated_amount=None,
        standard_charge_algorithm=None,
        additional_generic_notes=None,
        additional_payer_notes=None,
        modifiers=None,
    )


@pytest.fixture
def mock_standard_charge_list(mock_standard_charge):
    """Provide a mock StandardChargeList instance."""
    return StandardChargeList(charges=[mock_standard_charge])


class TestChargemasterPipeline:
    """Test the ChargemasterPipeline class."""

    @pytest.mark.asyncio
    async def test_run_with_success(self, sample_run_payload):
        """Test run method completes successfully with valid input."""
        charge_list = create_standard_charge_list()
        generator_response = charge_list.model_dump_json()
        data_service_response = {
            "items": [
                {
                    "index": {
                        "_id": charge_list.charges[0].id,
                        "status": 201,
                    }
                }
            ]
        }

        async with create_pipeline_test_context(
            generator_response, data_service_response
        ) as mocks:
            await mocks["pipeline_instance"].run_async(sample_run_payload)

            # Verify generator was called
            assert mocks["components"]["generator"].await_count == 1
            # Verify data service bulk_update_documents was called
            assert mocks["mock_data_client"].bulk_update_documents.await_count == 1

    @pytest.mark.asyncio
    async def test_run_with_es_failure(self, sample_run_payload):
        """Test run method completes successfully with valid input."""
        generator_response = create_standard_charge_list().model_dump_json()
        data_service_response = DataServiceUnavailable(
            "Simulated Elasticsearch failure"
        )

        async with create_pipeline_test_context(
            generator_response, data_service_response
        ) as mocks:
            assertRaises = pytest.raises(PipelineMaxComponentRuns)
            with assertRaises:
                await mocks["pipeline_instance"].run_async(sample_run_payload)

            assert mocks["components"]["generator"].await_count >= 3
            assert mocks["mock_data_client"].bulk_update_documents.await_count >= 3

    @pytest.mark.asyncio
    async def test_run_with_validation_failure(self, sample_run_payload):
        """Test run method completes successfully with valid input."""
        generator_response = """{ "foo": "bar" }"""

        async with create_pipeline_test_context(generator_response, None) as mocks:
            assertRaises = pytest.raises(PipelineMaxComponentRuns)
            with assertRaises:
                await mocks["pipeline_instance"].run_async(sample_run_payload)

            assert mocks["components"]["generator"].await_count >= 3
            assert mocks["components"]["schema_validator"].call_count >= 3
            assert mocks["mock_data_client"].bulk_update_documents.await_count == 0

    @pytest.mark.asyncio
    async def test_run_with_charge_length_validation_failure(self, sample_run_payload):
        """Test run method fails with a validation error when charges list is empty."""
        generator_response = """{ "charges": [] }"""

        async with create_pipeline_test_context(generator_response, None) as mocks:
            assertRaises = pytest.raises(PipelineMaxComponentRuns)
            with assertRaises:
                await mocks["pipeline_instance"].run_async(sample_run_payload)

            assert mocks["components"]["generator"].await_count >= 3
            assert mocks["components"]["schema_validator"].call_count >= 3
            assert mocks["mock_data_client"].bulk_update_documents.await_count == 0

    @pytest.mark.asyncio
    async def test_es_error_prompt_builder_receives_documents(self, sample_documents):
        """Test that es_error_prompt_builder receives documents when writes fail."""
        charge_list = create_standard_charge_list()
        generator_response = charge_list.model_dump_json()
        # Simulate partial failure - one document succeeds, one fails
        data_service_response = {
            "items": [
                {
                    "index": {
                        "_id": charge_list.charges[0].id,
                        "status": 400,  # Failure status
                        "error": "Simulated write error",
                    }
                }
            ]
        }

        # Create payload with only document_cleaner input
        test_payload = {"document_cleaner": {"documents": list(sample_documents)}}

        async with create_pipeline_test_context(
            generator_response, data_service_response
        ) as mocks:
            # The pipeline should hit max runs trying to retry the failed write
            with pytest.raises(PipelineMaxComponentRuns):
                await mocks["pipeline_instance"].run_async(test_payload)

            # Verify json_converter was called (to convert failed entities to documents)
            json_converter_spy = mocks["components"]["json_converter"]
            assert json_converter_spy.call_count >= 1

            # Verify es_error_prompt_builder was called with documents
            es_error_builder_spy = mocks["components"]["es_error_prompt_builder"]
            assert es_error_builder_spy.call_count >= 1

            # Check that documents were passed to es_error_prompt_builder
            call_args = es_error_builder_spy.call_args
            assert call_args is not None
            # The documents should be in the call arguments
            assert "documents" in call_args.kwargs or (
                len(call_args.args) > 0 and "documents" in str(call_args.args)
            )


class TestChargemasterPipelineFactory:
    """Test the ChargemasterPipelineFactory class."""

    @pytest.mark.asyncio
    async def test_run_batches_correctly(self, temp_csv_file):
        """Test run method batches rows according to batch_size."""
        charge_list = create_standard_charge_list()
        generator_response = charge_list.model_dump_json()
        data_service_response = {
            "items": [
                {
                    "index": {
                        "_id": charge_list.charges[0].id,
                        "status": 201,
                    }
                }
            ]
        }

        async with create_pipeline_factory_test_context(
            temp_csv_file, generator_response, data_service_response
        ) as mocks:
            await ChargemasterPipelineFactory().run(
                csv_file_path=temp_csv_file,
                contract_id="test-contract-123",
                payer_id="test-payer-456",
                payer_name="Test Payer Name 789",
                batch_size=1,
            )

            # Verify generator was called
            assert mocks["components"]["generator"].await_count == 2
            # Verify data service bulk_update_documents was called
            assert mocks["mock_data_client"].bulk_update_documents.await_count == 2
            # Verify file deletion was called
            mocks["mock_delete"].assert_called_once()

    @pytest.mark.asyncio
    async def test_run_deletes_file_on_error(self, temp_csv_file):
        """Test run method deletes CSV file even when pipeline errors."""
        charge_list = create_standard_charge_list()
        generator_response = charge_list.model_dump_json()
        data_service_response = {
            "items": [
                {
                    "index": {
                        "_id": charge_list.charges[0].id,
                        "status": 201,
                    }
                }
            ]
        }

        call_count = 0

        async def mock_run_async_side_effect(doc_id, entity):
            nonlocal call_count
            call_count += 1
            # First call is setting status to processing - succeed
            if call_count == 1:
                return {"entity": None}
            # Second call is setting to draft - raise an exception
            else:
                raise Exception("Simulated status update failure")

        # Mock the status updater to raise an exception on second call
        with patch(
            "app.pipelines.chargemaster.DataServicePydanticUpdater"
        ) as mock_updater_class:
            mock_updater_instance = AsyncMock()
            mock_updater_class.return_value = mock_updater_instance
            mock_updater_instance.run_async = AsyncMock(
                side_effect=mock_run_async_side_effect
            )

            async with create_pipeline_factory_test_context(
                temp_csv_file, generator_response, data_service_response
            ) as mocks:
                with pytest.raises(Exception, match="Simulated status update failure"):
                    await ChargemasterPipelineFactory().run(
                        csv_file_path=temp_csv_file,
                        contract_id="test-contract-123",
                        payer_id="test-payer-456",
                        payer_name="Test Payer Name 789",
                        batch_size=1,
                    )

                # Assert that file deletion was called even though exception was raised
                mocks["mock_delete"].assert_called_once()

    @pytest.mark.asyncio
    async def test_run_with_invalid_file_path(self):
        """Test run method with non-existent file path."""
        invalid_path = SanitizedFilePath("/non/existent/file.csv")

        async with create_pipeline_factory_test_context(None, None, None):
            with pytest.raises(TypeError):
                await ChargemasterPipelineFactory().run(
                    csv_file_path=invalid_path,
                    contract_id="test-contract-123",
                    payer_id="test-payer-456",
                    payer_name="Test Payer Name 789",
                    batch_size=5,
                )

    @pytest.mark.asyncio
    async def test_update_contract_status_only_updates_status_field(self):
        """Test that update_contract_status only passes status to updater.

        This test ensures that when updating a contract's status, we don't
        accidentally overwrite other fields with None or default values.
        Only the status should be set on the model passed to the updater,
        with the contract_id passed separately.
        """
        contract_id = "test-contract-456"
        target_status = Status.processing_error

        with patch(
            "app.pipelines.chargemaster.DataServicePydanticUpdater"
        ) as mock_updater_class:
            # Create a mock instance and mock its run_async method
            mock_updater_instance = AsyncMock()
            mock_updater_class.return_value = mock_updater_instance
            mock_updater_instance.run_async = AsyncMock(return_value={"entity": None})

            # Call the method under test
            factory = ChargemasterPipelineFactory()
            await factory.update_contract_status(contract_id, target_status)

            # Verify DataServicePydanticUpdater was instantiated with correct index
            mock_updater_class.assert_called_once_with("truepay_contracts")

            # Verify run_async was called exactly once
            mock_updater_instance.run_async.assert_called_once()

            # Extract the arguments that were passed to run_async
            call_args = mock_updater_instance.run_async.call_args
            passed_id = call_args[0][0]  # First positional argument
            passed_entity = call_args[0][1]  # Second positional argument

            # Assert that the contract_id was passed correctly
            assert passed_id == contract_id
            assert passed_entity.status == target_status

            # CRITICAL: Verify that ONLY status is set (not other defaults)
            # model_construct sets only the fields you pass, so we can verify
            # that no other fields were accidentally included
            entity_dict = passed_entity.model_dump()

            # The entity should only have status set to a non-None value
            # All other fields should be None
            expected_set_fields = {"status"}
            actual_set_fields = {k for k, v in entity_dict.items() if v is not None}

            assert actual_set_fields == expected_set_fields, (
                f"Expected only {expected_set_fields} to be set, "
                f"but found {actual_set_fields}. "
                "This means additional fields are being set when updating status, "
                "which could overwrite existing contract data."
            )

    @pytest.mark.asyncio
    async def test_update_contract_status_with_different_statuses(self):
        """Test update_contract_status works with different Status enum values."""
        contract_id = "test-contract-789"

        # Test with different status values
        test_statuses = [Status.draft, Status.processing_error]

        for status in test_statuses:
            with patch(
                "app.pipelines.chargemaster.DataServicePydanticUpdater"
            ) as mock_updater_class:
                mock_updater_instance = AsyncMock()
                mock_updater_class.return_value = mock_updater_instance
                mock_updater_instance.run_async = AsyncMock(
                    return_value={"entity": None}
                )

                factory = ChargemasterPipelineFactory()
                await factory.update_contract_status(contract_id, status)

                # Verify the correct status was passed
                call_args = mock_updater_instance.run_async.call_args
                passed_id = call_args[0][0]
                passed_entity = call_args[0][1]
                assert passed_entity.status == status
                assert passed_id == contract_id

    @pytest.mark.asyncio
    async def test_run_sets_status_to_draft_on_success(self, temp_csv_file):
        """Test that run sets contract status to draft when processing succeeds."""
        contract_id = "test-contract-success-123"
        charge_list = create_standard_charge_list()
        generator_response = charge_list.model_dump_json()
        data_service_response = {
            "items": [
                {
                    "index": {
                        "_id": charge_list.charges[0].id,
                        "status": 201,
                    }
                }
            ]
        }

        with patch(
            "app.pipelines.chargemaster.DataServicePydanticUpdater"
        ) as mock_updater_class:
            mock_updater_instance = AsyncMock()
            mock_updater_class.return_value = mock_updater_instance
            mock_updater_instance.run_async = AsyncMock(return_value={"entity": None})

            async with create_pipeline_factory_test_context(
                temp_csv_file, generator_response, data_service_response
            ):
                await ChargemasterPipelineFactory().run(
                    csv_file_path=temp_csv_file,
                    contract_id=contract_id,
                    payer_id="test-payer-456",
                    payer_name="Test Payer Name 789",
                    batch_size=1,
                )

                # Verify update_contract_status was called
                assert mock_updater_instance.run_async.call_count >= 1

                # Get the last call to verify final status is draft
                last_call_args = mock_updater_instance.run_async.call_args_list[-1]
                final_id = last_call_args[0][0]
                final_entity = last_call_args[0][1]

                assert final_id == contract_id
                assert final_entity.status == Status.draft

    @pytest.mark.asyncio
    async def test_run_sets_status_to_processing_error_on_failure(self, temp_csv_file):
        """Test that run sets contract status to processing_error on failure."""
        contract_id = "test-contract-error-456"
        charge_list = create_standard_charge_list()
        generator_response = charge_list.model_dump_json()
        data_service_response = {
            "items": [
                {
                    "index": {
                        "_id": charge_list.charges[0].id,
                        "status": 201,
                    }
                }
            ]
        }

        call_count = 0

        async def mock_run_async_side_effect(doc_id, entity):
            nonlocal call_count
            call_count += 1
            # First call is setting status to processing - succeed
            if call_count == 1:
                return {"entity": None}
            # Second call would be setting to draft - raise an exception
            else:
                raise Exception("Simulated final status update failure")

        with patch(
            "app.pipelines.chargemaster.DataServicePydanticUpdater"
        ) as mock_updater_class:
            mock_updater_instance = AsyncMock()
            mock_updater_class.return_value = mock_updater_instance
            mock_updater_instance.run_async = AsyncMock(
                side_effect=mock_run_async_side_effect
            )

            async with create_pipeline_factory_test_context(
                temp_csv_file, generator_response, data_service_response
            ):
                with pytest.raises(
                    Exception, match="Simulated final status update failure"
                ):
                    await ChargemasterPipelineFactory().run(
                        csv_file_path=temp_csv_file,
                        contract_id=contract_id,
                        payer_id="test-payer-456",
                        payer_name="Test Payer Name 789",
                        batch_size=1,
                    )

            # Verify update_contract_status was called at least twice
            # (once for processing, once for processing_error after the exception)
            assert mock_updater_instance.run_async.call_count >= 2

            # Find the call where status was set to processing_error
            processing_error_calls = [
                call
                for call in mock_updater_instance.run_async.call_args_list
                if call[0][1].status == Status.processing_error
            ]

            assert len(processing_error_calls) >= 1, (
                "Expected at least one call with Status.processing_error, "
                "but none were found"
            )

            # Verify the processing_error call had the correct contract_id
            error_id = processing_error_calls[0][0][0]
            error_entity = processing_error_calls[0][0][1]
            assert error_id == contract_id
            assert error_entity.status == Status.processing_error
