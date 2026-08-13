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
            "elasticsearch_pusher": {
                "save_result": {
                    "doc_id": "test-doc-123",
                    "index": "master_schema",
                    "version": 1,
                    "result": "created",
                }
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
        mock_result = {"elasticsearch_pusher": {}}  # Missing save_result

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
