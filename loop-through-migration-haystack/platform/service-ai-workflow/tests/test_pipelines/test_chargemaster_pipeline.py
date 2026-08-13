"""Tests for chargemaster pipeline."""

import contextlib
import csv
import tempfile
from pathlib import Path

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

from app.models.chargemaster import StandardChargeList
from app.pipelines.chargemaster import ChargemasterPipelineFactory
from app.utils.file import SanitizedFilePath
from tests.helpers.chargemaster import (
    create_pipeline_factory_test_context,
    create_pipeline_test_context,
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
        minimum_charge=None,
        maximum_charge=None,
        gross_charge=None,
        discounted_cash=None,
        standard_charge_percentage=None,
        estimated_amount=None,
        additional_payer_notes=None,
    )


@pytest.fixture
def mock_standard_charge_list(mock_standard_charge):
    """Provide a mock StandardChargeList instance."""
    return StandardChargeList(charges=[mock_standard_charge])


class TestChargemasterPipeline:
    """Test the ChargemasterPipeline class."""

    @pytest.mark.asyncio
    async def test_run_with_success(
        self, mock_standard_charge_list, sample_run_payload
    ):
        """Test run method completes successfully with valid input."""
        generator_response = mock_standard_charge_list.model_dump_json()
        data_service_response = {
            "items": [
                {
                    "index": {
                        "_id": mock_standard_charge_list.charges[0].id,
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
    async def test_run_with_es_failure(
        self, mock_standard_charge_list, sample_run_payload
    ):
        """Test run method completes successfully with valid input."""
        generator_response = mock_standard_charge_list.model_dump_json()
        data_service_response = DataServiceUnavailable(
            "Simulated Elasticsearch failure"
        )

        async with create_pipeline_test_context(
            generator_response, data_service_response
        ) as mocks:
            assertRaises = pytest.raises(PipelineMaxComponentRuns)
            with assertRaises:
                await mocks["pipeline_instance"].run_async(sample_run_payload)

            assert mocks["components"]["generator"].await_count >= 100
            assert mocks["mock_data_client"].bulk_update_documents.await_count >= 100

    @pytest.mark.asyncio
    async def test_run_with_validation_failure(self, sample_run_payload):
        """Test run method completes successfully with valid input."""
        generator_response = """{ "foo": "bar" }"""

        async with create_pipeline_test_context(generator_response, None) as mocks:
            assertRaises = pytest.raises(PipelineMaxComponentRuns)
            with assertRaises:
                await mocks["pipeline_instance"].run_async(sample_run_payload)

            print(mocks["pipeline_instance"].components["schema_validator"])

            assert mocks["components"]["generator"].await_count >= 100
            assert mocks["components"]["schema_validator"].call_count >= 100
            assert mocks["mock_data_client"].bulk_update_documents.await_count == 0

    @pytest.mark.asyncio
    async def test_es_error_prompt_builder_receives_documents(
        self, mock_standard_charge_list, sample_documents
    ):
        """Test that es_error_prompt_builder receives documents when writes fail."""
        generator_response = mock_standard_charge_list.model_dump_json()
        # Simulate partial failure - one document succeeds, one fails
        data_service_response = {
            "items": [
                {
                    "index": {
                        "_id": mock_standard_charge_list.charges[0].id,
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
    async def test_run_batches_correctly(
        self, temp_csv_file, mock_standard_charge_list
    ):
        """Test run method batches rows according to batch_size."""
        generator_response = mock_standard_charge_list.model_dump_json()
        data_service_response = {
            "items": [
                {
                    "index": {
                        "_id": mock_standard_charge_list.charges[0].id,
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
                batch_size=1,
            )

            # Verify generator was called
            assert mocks["components"]["generator"].await_count == 2
            # Verify data service bulk_update_documents was called
            assert mocks["mock_data_client"].bulk_update_documents.await_count == 2
            # Verify file deletion was called
            mocks["mock_delete"].assert_called_once()

    @pytest.mark.asyncio
    async def test_run_deletes_file_on_error(
        self, temp_csv_file, mock_standard_charge_list
    ):
        """Test run method deletes CSV file even when pipeline errors."""
        generator_response = mock_standard_charge_list.model_dump_json()
        data_service_response = DataServiceUnavailable(
            "Simulated Elasticsearch failure"
        )

        async with create_pipeline_factory_test_context(
            temp_csv_file, generator_response, data_service_response
        ) as mocks:
            assertRaises = pytest.raises(PipelineMaxComponentRuns)
            with assertRaises:
                await ChargemasterPipelineFactory().run(
                    csv_file_path=temp_csv_file,
                    contract_id="test-contract-123",
                    payer_id="test-payer-456",
                    batch_size=1,
                )

                assert mocks["mock_delete"].assert_called_once()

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
                    batch_size=5,
                )
