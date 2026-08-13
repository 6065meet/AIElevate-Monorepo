"""Tests for pipeline API endpoints."""

import json
from unittest.mock import AsyncMock, patch

import pytest
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


class TestMasterSchemaEndpoint:
    """Tests for the master schema endpoint."""

    @pytest.mark.asyncio
    async def test_run_master_schema_success(self):
        """Test successful master schema pipeline execution."""
        mock_result = {
            "output_formatter": {
                "claim_id": "CLM-001",
                "elastic_write_result": {
                    "doc_id": "test-doc-123",
                    "index": "master_schema",
                    "version": 1,
                    "result": "created",
                },
            }
        }

        with patch(
            "app.api.v1.endpoints.pipelines.MasterSchemaPipeline"
        ) as MockPipeline:
            mock_pipeline_instance = AsyncMock()
            mock_pipeline_instance.run = AsyncMock(return_value=mock_result)
            MockPipeline.return_value = mock_pipeline_instance

            response = client.post(
                "/api/v1/workflows/compute/master_schema",
                json={
                    "claim_id": "CLM-001",
                    "trans_id": "TXN-001",
                    "connection_id": "CONN-001",
                    "org_id": "ORG-001",
                },
            )

            assert response.status_code == 200
            data = response.json()
            assert data["pipeline"] == "master_schema"

            answer = json.loads(data["answer"])
            assert answer["status"] == "success"
            assert answer["claim_id"] == "CLM-001"
            assert answer["document_id"] == "test-doc-123"
            assert answer["index"] == "master_schema"
            assert answer["result"] == "created"

            # Verify pipeline was called with correct arguments
            mock_pipeline_instance.run.assert_called_once_with(
                claim_id="CLM-001",
                trans_id="TXN-001",
                connection_id="CONN-001",
                org_id="ORG-001",
            )

    @pytest.mark.asyncio
    async def test_run_master_schema_pipeline_failure(self):
        """Test master schema endpoint handles pipeline failures."""
        with patch(
            "app.api.v1.endpoints.pipelines.MasterSchemaPipeline"
        ) as MockPipeline:
            mock_pipeline_instance = AsyncMock()
            mock_pipeline_instance.run = AsyncMock(
                side_effect=RuntimeError("Pipeline execution failed")
            )
            MockPipeline.return_value = mock_pipeline_instance

            response = client.post(
                "/api/v1/workflows/compute/master_schema",
                json={
                    "claim_id": "CLM-002",
                    "trans_id": "TXN-002",
                    "connection_id": "CONN-002",
                    "org_id": "ORG-002",
                },
            )

            assert response.status_code == 500
            assert "Pipeline execution failed" in response.json()["detail"]

    @pytest.mark.asyncio
    async def test_run_master_schema_missing_fields(self):
        """Test master schema endpoint requires all fields."""
        response = client.post(
            "/api/v1/workflows/compute/master_schema",
            json={
                "claim_id": "CLM-003",
                # Missing trans_id, connection_id, org_id
            },
        )

        assert response.status_code == 422  # Unprocessable Entity

    @pytest.mark.asyncio
    async def test_run_master_schema_empty_es_result(self):
        """Test master schema handles missing Elasticsearch result."""
        mock_result = {
            "output_formatter": {
                "claim_id": "CLM-004",
                "elastic_write_result": {},  # Missing doc_id, index
            }
        }

        with patch(
            "app.api.v1.endpoints.pipelines.MasterSchemaPipeline"
        ) as MockPipeline:
            mock_pipeline_instance = AsyncMock()
            mock_pipeline_instance.run = AsyncMock(return_value=mock_result)
            MockPipeline.return_value = mock_pipeline_instance

            response = client.post(
                "/api/v1/workflows/compute/master_schema",
                json={
                    "claim_id": "CLM-004",
                    "trans_id": "TXN-004",
                    "connection_id": "CONN-004",
                    "org_id": "ORG-004",
                },
            )

            assert response.status_code == 200
            data = response.json()
            answer = json.loads(data["answer"])
            assert answer["status"] == "success"
            assert answer["claim_id"] == "CLM-004"
            # Should handle missing fields gracefully
            assert answer["document_id"] is None
            assert answer["index"] is None


class TestProcessSingleClaimEndpoint:
    """Tests for the process single claim endpoint."""

    @pytest.mark.asyncio
    async def test_run_process_single_claim_success(self):
        """Test successful process single claim pipeline execution."""
        mock_result = {
            "save_processed_claim": {
                "save_result": {
                    "doc_id": "test-doc-456",
                    "index": "processed_claims",
                    "version": 1,
                    "result": "created",
                }
            }
        }

        with patch(
            "app.api.v1.endpoints.pipelines.ProcessSingleClaimPipeline"
        ) as MockPipeline, patch(
            "app.api.v1.endpoints.pipelines.execution_context"
        ) as mock_exec_context:
            # Mock the execution_context async context manager
            mock_context_manager = AsyncMock()
            mock_context_manager.__aenter__ = AsyncMock(return_value=None)
            mock_context_manager.__aexit__ = AsyncMock(return_value=None)
            mock_exec_context.return_value = mock_context_manager

            # Mock the pipeline
            mock_pipeline_instance = AsyncMock()
            mock_pipeline_instance.run_async = AsyncMock(return_value=mock_result)
            MockPipeline.return_value = mock_pipeline_instance

            response = client.post(
                "/api/v1/workflows/compute/process_single_claim",
                json={
                    "claim_id": "CLM-101",
                    "organization_id": "ORG-101",
                },
            )

            assert response.status_code == 200
            data = response.json()
            assert data["pipeline"] == "process_single_claim"

            answer = json.loads(data["answer"])
            assert answer["status"] == "success"
            assert answer["claim_id"] == "CLM-101"
            assert answer["document_id"] == "test-doc-456"
            assert answer["index"] == "processed_claims"
            assert answer["result"] == "created"

            mock_pipeline_instance.run_async.assert_called_once_with(
                claim_id="CLM-101",
                organization_id="ORG-101",
            )

    @pytest.mark.asyncio
    async def test_run_process_single_claim_pipeline_failure(self):
        """Test process single claim endpoint handles pipeline failures."""
        with patch(
            "app.api.v1.endpoints.pipelines.ProcessSingleClaimPipeline"
        ) as MockPipeline, patch(
            "app.api.v1.endpoints.pipelines.execution_context"
        ) as mock_exec_context:
            # Mock the execution_context async context manager
            mock_context_manager = AsyncMock()
            mock_context_manager.__aenter__ = AsyncMock(return_value=None)
            mock_context_manager.__aexit__ = AsyncMock(return_value=None)
            mock_exec_context.return_value = mock_context_manager

            # Mock the pipeline with error
            mock_pipeline_instance = AsyncMock()
            mock_pipeline_instance.run_async = AsyncMock(
                side_effect=RuntimeError("Pipeline execution failed")
            )
            MockPipeline.return_value = mock_pipeline_instance

            response = client.post(
                "/api/v1/workflows/compute/process_single_claim",
                json={
                    "claim_id": "CLM-102",
                    "organization_id": "ORG-102",
                },
            )

            assert response.status_code == 500
            assert "Pipeline execution failed" in response.json()["detail"]

    @pytest.mark.asyncio
    async def test_run_process_single_claim_missing_fields(self):
        """Test process single claim endpoint requires all fields."""
        response = client.post(
            "/api/v1/workflows/compute/process_single_claim",
            json={
                "claim_id": "CLM-103",
            },
        )

        assert response.status_code == 422

    @pytest.mark.asyncio
    async def test_run_process_single_claim_empty_save_result(self):
        """Test process single claim handles missing save result."""
        mock_result = {"save_processed_claim": {}}

        with patch(
            "app.api.v1.endpoints.pipelines.ProcessSingleClaimPipeline"
        ) as MockPipeline, patch(
            "app.api.v1.endpoints.pipelines.execution_context"
        ) as mock_exec_context:
            # Mock the execution_context async context manager
            mock_context_manager = AsyncMock()
            mock_context_manager.__aenter__ = AsyncMock(return_value=None)
            mock_context_manager.__aexit__ = AsyncMock(return_value=None)
            mock_exec_context.return_value = mock_context_manager

            # Mock the pipeline
            mock_pipeline_instance = AsyncMock()
            mock_pipeline_instance.run_async = AsyncMock(return_value=mock_result)
            MockPipeline.return_value = mock_pipeline_instance

            response = client.post(
                "/api/v1/workflows/compute/process_single_claim",
                json={
                    "claim_id": "CLM-104",
                    "organization_id": "ORG-104",
                },
            )

            assert response.status_code == 200
            data = response.json()
            answer = json.loads(data["answer"])
            assert answer["status"] == "success"
            assert answer["claim_id"] == "CLM-104"
            assert answer["document_id"] is None
            assert answer["index"] is None
