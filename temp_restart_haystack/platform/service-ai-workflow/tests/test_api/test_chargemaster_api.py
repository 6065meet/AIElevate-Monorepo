"""Tests for chargemaster API endpoints."""

import asyncio
from unittest.mock import patch

import pytest
from fastapi import HTTPException
from helpers.chargemaster import create_api_test_context
from pydantic_core import ValidationError

from app.models.pipelines import PipelineRequest, PipelineResponse


class TestChargemasterEndpoint:
    """Test the chargemaster API endpoint."""

    @pytest.mark.asyncio
    async def test_run_chargemaster_success(self):
        """Test running chargemaster pipeline successfully."""
        from app.api.v1.endpoints.pipelines import run_chargemaster

        request = PipelineRequest(
            query="",
            params={
                "csv_filename": "test_contract.csv",
                "contract_id": "contract-123",
                "payer_id": "payer-456",
                "payer_name": "Payer Name 789",
            },
        )

        with create_api_test_context() as mocks:
            result = await run_chargemaster(request)
            # Yield to the event loop so the scheduled background task executes
            # before we assert on the factory and run calls.
            await asyncio.sleep(0)

            assert isinstance(result, PipelineResponse)
            assert result.pipeline == "chargemaster"
            assert "started successfully" in result.answer

            # Verify pipeline was created and task was created
            mocks["mock_pipeline_class"].assert_called_once()
            mocks["mock_create_task"].assert_called_once()
            mocks["mock_task"].add_done_callback.assert_called_once()

    @pytest.mark.asyncio
    async def test_run_chargemaster_invalid_params_type(self):
        """Test that invalid params type raises ValidationError at Pydantic level."""
        # Pydantic validates params must be a dict, so this raises ValidationError
        # before the endpoint logic runs
        with pytest.raises(ValidationError):
            PipelineRequest(query="", params="invalid_string_not_dict")  # type: ignore

    @pytest.mark.asyncio
    async def test_run_chargemaster_null_contract_id(self):
        """Test running chargemaster with null contract_id."""
        from app.api.v1.endpoints.pipelines import run_chargemaster

        request = PipelineRequest(
            query="",
            params={
                "csv_filename": "test_contract.csv",
                "contract_id": None,
                "payer_id": "payer-456",
                "payer_name": "Payer Name 789",
            },
        )

        with create_api_test_context():
            with pytest.raises(HTTPException) as exc_info:
                await run_chargemaster(request)

            assert exc_info.value.status_code == 400
            assert "contract_id parameter cannot be null" in exc_info.value.detail

    @pytest.mark.asyncio
    async def test_run_chargemaster_null_payer_id(self):
        """Test running chargemaster with null payer_id."""
        from app.api.v1.endpoints.pipelines import run_chargemaster

        request = PipelineRequest(
            query="",
            params={
                "csv_filename": "test_contract.csv",
                "contract_id": "contract-123",
                "payer_id": None,
                "payer_name": "Payer Name 789",
            },
        )

        with create_api_test_context():
            with pytest.raises(HTTPException) as exc_info:
                await run_chargemaster(request)

            assert exc_info.value.status_code == 400
            assert "payer_id parameter cannot be null" in exc_info.value.detail

    @pytest.mark.asyncio
    async def test_run_chargemaster_null_payer_name(self):
        """Test running chargemaster with null payer_name."""
        from app.api.v1.endpoints.pipelines import run_chargemaster

        request = PipelineRequest(
            query="",
            params={
                "csv_filename": "test_contract.csv",
                "contract_id": "contract-123",
                "payer_id": "payer-456",
                "payer_name": None,
            },
        )

        with create_api_test_context():
            with pytest.raises(HTTPException) as exc_info:
                await run_chargemaster(request)

            assert exc_info.value.status_code == 400
            assert "payer_name parameter cannot be null" in exc_info.value.detail

    @pytest.mark.asyncio
    async def test_run_chargemaster_empty_contract_id(self):
        """Test running chargemaster with empty string contract_id."""
        from app.api.v1.endpoints.pipelines import run_chargemaster

        request = PipelineRequest(
            query="",
            params={
                "csv_filename": "test_contract.csv",
                "contract_id": "",
                "payer_id": "payer-456",
                "payer_name": "Payer Name 789",
            },
        )

        with create_api_test_context():
            with pytest.raises(HTTPException) as exc_info:
                await run_chargemaster(request)

            assert exc_info.value.status_code == 400
            assert "contract_id parameter cannot be null" in exc_info.value.detail

    @pytest.mark.asyncio
    async def test_run_chargemaster_empty_payer_id(self):
        """Test running chargemaster with empty string payer_id."""
        from app.api.v1.endpoints.pipelines import run_chargemaster

        request = PipelineRequest(
            query="",
            params={
                "csv_filename": "test_contract.csv",
                "contract_id": "contract-123",
                "payer_id": "",
                "payer_name": "Payer Name 789",
            },
        )

        with create_api_test_context():
            with pytest.raises(HTTPException) as exc_info:
                await run_chargemaster(request)

            assert exc_info.value.status_code == 400
            assert "payer_id parameter cannot be null" in exc_info.value.detail

    @pytest.mark.asyncio
    async def test_run_chargemaster_empty_payer_name(self):
        """Test running chargemaster with empty string payer_name."""
        from app.api.v1.endpoints.pipelines import run_chargemaster

        request = PipelineRequest(
            query="",
            params={
                "csv_filename": "test_contract.csv",
                "contract_id": "contract-123",
                "payer_id": "payer-456",
                "payer_name": "",
            },
        )

        with create_api_test_context():
            with pytest.raises(HTTPException) as exc_info:
                await run_chargemaster(request)

            assert exc_info.value.status_code == 400
            assert "payer_name parameter cannot be null" in exc_info.value.detail

    @pytest.mark.asyncio
    async def test_run_chargemaster_sanitizes_filename(self):
        """Test that chargemaster endpoint sanitizes the filename."""
        from app.api.v1.endpoints.pipelines import run_chargemaster

        request = PipelineRequest(
            query="",
            params={
                "csv_filename": "../../malicious.csv",
                "contract_id": "contract-123",
                "payer_id": "payer-456",
                "payer_name": "Payer Name 789",
            },
        )

        with create_api_test_context(csv_filename="malicious.csv") as mocks:
            await run_chargemaster(request)
            # Yield to the event loop so the scheduled background task executes.
            await asyncio.sleep(0)

            # Verify filename was verified and sanitized
            mocks["mock_verify"].assert_called_once_with("../../malicious.csv")
            mocks["mock_sanitize"].assert_called_once_with("malicious.csv")

            # Verify sanitized path was passed to pipeline
            mocks["mock_pipeline"].run.assert_called_once()
            args, kwargs = mocks["mock_pipeline"].run.call_args
            assert args[0] == "malicious.csv"

    @pytest.mark.asyncio
    async def test_run_chargemaster_runs_in_background(self):
        """Test that chargemaster pipeline runs in background task."""
        from app.api.v1.endpoints.pipelines import run_chargemaster

        request = PipelineRequest(
            query="",
            params={
                "csv_filename": "test_contract.csv",
                "contract_id": "contract-123",
                "payer_id": "payer-456",
                "payer_name": "Payer Name 789",
            },
        )

        with create_api_test_context() as mocks:
            result = await run_chargemaster(request)

            # Verify task was created with the pipeline run coroutine
            mocks["mock_create_task"].assert_called_once()

            # Verify response is returned immediately
            assert result.pipeline == "chargemaster"
            assert "started successfully" in result.answer

    @pytest.mark.asyncio
    async def test_run_chargemaster_with_all_params(self):
        """Test running chargemaster with all parameters."""
        from app.api.v1.endpoints.pipelines import run_chargemaster

        request = PipelineRequest(
            query="",
            params={
                "csv_filename": "detailed_contract.csv",
                "contract_id": "contract-xyz-789",
                "payer_id": "payer-abc-123",
                "payer_name": "Payer Name 789",
            },
        )

        with create_api_test_context(csv_filename="detailed_contract.csv") as mocks:
            result = await run_chargemaster(request)
            # Yield to the event loop so the scheduled background task executes.
            await asyncio.sleep(0)

            # Verify all parameters were passed to pipeline
            mocks["mock_pipeline"].run.assert_called_once()
            args, kwargs = mocks["mock_pipeline"].run.call_args
            assert args[0] == "detailed_contract.csv"
            assert kwargs["contract_id"] == "contract-xyz-789"
            assert kwargs["payer_id"] == "payer-abc-123"
            assert kwargs["payer_name"] == "Payer Name 789"

            assert result.pipeline == "chargemaster"

    @pytest.mark.asyncio
    async def test_run_chargemaster_error_callback(self):
        """Test that error callback is properly attached to background task."""
        from app.api.v1.endpoints.pipelines import run_chargemaster

        request = PipelineRequest(
            query="",
            params={
                "csv_filename": "test_contract.csv",
                "contract_id": "contract-123",
                "payer_id": "payer-456",
                "payer_name": "Payer Name 789",
            },
        )

        with create_api_test_context() as mocks:
            callback_func = None

            def capture_callback(cb):
                nonlocal callback_func
                callback_func = cb

            mocks["mock_task"].add_done_callback = capture_callback

            await run_chargemaster(request)

            # Verify callback was added
            assert callback_func is not None

            # Test callback with exception
            mocks["mock_task"].exception.return_value = ValueError("Pipeline failed")
            with patch("app.api.v1.endpoints.pipelines.logger") as mock_logger:
                callback_func(mocks["mock_task"])
                mock_logger.error.assert_called_once()

            # Test callback with no exception
            mocks["mock_task"].exception.return_value = None
            with patch("app.api.v1.endpoints.pipelines.logger") as mock_logger:
                callback_func(mocks["mock_task"])
                mock_logger.error.assert_not_called()
