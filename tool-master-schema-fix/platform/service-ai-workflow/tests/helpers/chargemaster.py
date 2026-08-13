"""Helpers for testing the Chargemaster pipeline and API endpoints."""

import asyncio
import contextlib
from unittest.mock import AsyncMock, MagicMock, patch

from haystack.dataclasses import ChatMessage
from pydantic_generated_models.contract_standard_charge import (
    CodeType,
    ContractStandardCharge,
    Methodology,
    PlanType,
    Setting,
)

from app.models.chargemaster import StandardChargeList
from app.pipelines.chargemaster import ChargemasterPipeline


def create_standard_charge(id: int = 1):
    """Provide a mock ContractStandardCharge instance."""
    return ContractStandardCharge(
        id=f"test-charge-id-{id}",
        contract_id="test-contract-123",
        payer_id="test-payer-456",
        code=f"052{id}",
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


def create_standard_charge_list() -> StandardChargeList:
    """Provide a mock StandardChargeList instance."""
    charges = []
    for i in range(1, 6):
        charges.append(create_standard_charge(i))
    return StandardChargeList(charges=charges)


@contextlib.asynccontextmanager
async def create_pipeline_test_context(generator_response, data_service_response):
    """Context manager for setting up pipeline test mocks and spies."""
    with patch(
        "app.components.gateways.data_service.DataServiceClient"
    ) as mock_data_service_class:
        # Create a mock instance
        mock_data_client = AsyncMock()
        mock_data_service_class.return_value = mock_data_client

        # Configure bulk_update_documents to return
        if isinstance(data_service_response, Exception):
            mock_data_client.bulk_update_documents.side_effect = data_service_response
        else:
            mock_data_client.bulk_update_documents.return_value = data_service_response

        # Mock the close method
        mock_data_client.close.return_value = None

        # Create pipeline instance with lower max_runs for faster tests
        pipeline = ChargemasterPipeline(max_runs_per_component=3)

        # Define which components to mock vs spy
        components_to_mock = {
            "generator": {
                "method": "run_async",
                "mock_type": AsyncMock,
                "return_value": {
                    "replies": [ChatMessage.from_assistant(generator_response)]
                },
            }
        }

        # Setup mocks and spies for all components
        observed_components = {}
        spy_patches = []

        try:
            for component_name, component in pipeline.components.items():
                # Determine the method to patch
                if hasattr(component, "run_async"):
                    method_name = "run_async"
                elif hasattr(component, "run"):
                    method_name = "run"
                else:
                    continue

                # Check if this component should be mocked
                if component_name in components_to_mock:
                    mock_config = components_to_mock[component_name]
                    patcher = patch.object(
                        component,
                        mock_config.get("method", method_name),
                        new_callable=mock_config.get("mock_type", AsyncMock),
                    )
                    comp_mock = patcher.__enter__()

                    # Configure the mock
                    if "return_value" in mock_config:
                        comp_mock.return_value = mock_config["return_value"]
                    if "side_effect" in mock_config:
                        comp_mock.side_effect = mock_config["side_effect"]

                    spy_patches.append(patcher)
                    observed_components[component_name] = comp_mock
                else:
                    # Create a spy for components we're not mocking
                    original_method = getattr(component, method_name)
                    patcher = patch.object(
                        component, method_name, wraps=original_method
                    )
                    spy = patcher.__enter__()
                    spy_patches.append(patcher)
                    observed_components[component_name] = spy

            # Yield everything to the test
            yield {
                "pipeline_instance": pipeline,
                "components": observed_components,
                "mock_data_client": mock_data_client,
                # 'mock_delete': mock_delete,
                "component_spies": {
                    k: v
                    for k, v in observed_components.items()
                    if k not in components_to_mock
                },
                "component_mocks": {
                    k: v
                    for k, v in observed_components.items()
                    if k in components_to_mock
                },
            }
        finally:
            # Clean up all patches
            for patcher in spy_patches:
                patcher.__exit__(None, None, None)


@contextlib.asynccontextmanager
async def create_pipeline_factory_test_context(
    temp_csv_file, generator_response, data_service_response
):
    """Context manager for setting up pipeline factory test mocks and spies."""
    async with create_pipeline_test_context(
        generator_response, data_service_response
    ) as mocks:
        with (
            patch(
                "app.pipelines.chargemaster.verify_file_path",
                return_value=temp_csv_file,
            ),
            patch("app.pipelines.chargemaster.verify_and_delete_file") as mock_delete,
            patch(
                "app.pipelines.chargemaster.ChargemasterPipeline",
                return_value=mocks["pipeline_instance"],
            ),
        ):
            yield {
                "pipeline_instance": mocks["pipeline_instance"],
                "components": mocks["components"],
                "mock_data_client": mocks["mock_data_client"],
                "mock_delete": mock_delete,
                "component_spies": mocks["component_spies"],
                "component_mocks": mocks["component_mocks"],
            }


@contextlib.contextmanager
def create_api_test_context(csv_filename="test_contract.csv"):
    """Context manager for setting up API endpoint test mocks."""
    with (
        patch(
            "app.api.v1.endpoints.pipelines.verify_filename",
            return_value=csv_filename,
        ) as mock_verify,
        patch(
            "app.api.v1.endpoints.pipelines.sanitize_file_path",
            return_value=csv_filename,
        ) as mock_sanitize,
        patch(
            "app.api.v1.endpoints.pipelines.ChargemasterPipelineFactory"
        ) as mock_pipeline_class,
    ):
        # Create mock pipeline instance
        mock_pipeline = MagicMock()
        # Use AsyncMock for the run method to properly handle await
        mock_pipeline.run = AsyncMock(return_value=None)
        mock_pipeline_class.return_value = mock_pipeline

        with patch(
            "app.api.v1.endpoints.pipelines.asyncio.create_task"
        ) as mock_create_task:
            # Create mock task
            mock_task = MagicMock()
            mock_task.add_done_callback = MagicMock()

            # Make create_task consume the coroutine to avoid warnings
            def _create_task(task_coroutine):
                # Schedule on the running loop so the factory mock inside the
                # wrapper coroutine actually executes when the test yields.
                asyncio.get_running_loop().create_task(task_coroutine)
                return mock_task

            mock_create_task.side_effect = _create_task

            yield {
                "mock_verify": mock_verify,
                "mock_sanitize": mock_sanitize,
                "mock_pipeline_class": mock_pipeline_class,
                "mock_pipeline": mock_pipeline,
                "mock_create_task": mock_create_task,
                "mock_task": mock_task,
            }
