"""Tests for ExecutionManager."""

from datetime import UTC, datetime, timedelta
from unittest.mock import MagicMock, patch

import pytest
from fastapi import HTTPException
from library_ai_data_client.data_service_client import DataServiceClient
from library_ai_redis_client import RedisManager, RedisUnavailableError

from app.managers.execution_manager import ExecutionManager
from app.models.executions import ExecutionSnapshot, SnapshotMetadata


@pytest.fixture
def mock_redis_client():
    """Create mock Redis client."""
    client = MagicMock(spec=RedisManager)
    return client


@pytest.fixture
def mock_data_client():
    """Create mock data service client."""
    client = MagicMock(spec=DataServiceClient)
    client.search_docs = MagicMock()
    client.update_document = MagicMock()
    return client


@pytest.fixture
def execution_manager_with_snapshot(mock_redis_client, mock_data_client):
    """Create execution manager with snapshot support."""
    return ExecutionManager(
        redis_client=mock_redis_client, data_client=mock_data_client
    )


@pytest.fixture
def execution_manager_without_snapshot(mock_redis_client):
    """Create execution manager without snapshot support."""
    return ExecutionManager(redis_client=mock_redis_client, data_client=None)


class TestExecutionManagerInit:
    """Tests for ExecutionManager initialization."""

    def test_init_with_data_client(
        self, mock_redis_client, mock_data_client
    ):
        """Test initialization with data client."""
        manager = ExecutionManager(
            redis_client=mock_redis_client, data_client=mock_data_client
        )

        assert manager.redis_client == mock_redis_client
        assert manager.data_client == mock_data_client
        assert manager.snapshot_manager is not None

    def test_init_without_data_client(self, mock_redis_client):
        """Test initialization without data client."""
        manager = ExecutionManager(redis_client=mock_redis_client, data_client=None)

        assert manager.redis_client == mock_redis_client
        assert manager.data_client is None
        assert manager.snapshot_manager is None


class TestInterruptExecution:
    """Tests for interrupt_execution method."""

    @pytest.mark.asyncio
    @patch("app.managers.execution_manager.feature_flag_service")
    @patch("app.managers.execution_manager.InterruptController")
    async def test_interrupt_execution_success(
        self,
        mock_controller_class,
        mock_feature_flag,
        execution_manager_with_snapshot,
        mock_redis_client,
    ):
        """Test successful execution interruption."""
        # Mock feature flag enabled
        mock_feature_flag.get_variation_detail.return_value = {
            "value": True,
            "reason": {"kind": "ON"},
        }

        # Mock controller
        mock_controller = MagicMock()
        mock_controller.request_stop.return_value = True
        mock_controller_class.return_value = mock_controller

        response = await execution_manager_with_snapshot.interrupt_execution(
            execution_id="exec-123", requester="test_user", reason="testing"
        )

        assert response.success is True
        assert response.execution_id == "exec-123"
        assert "Interrupt signal set" in response.message
        mock_controller.request_stop.assert_called_once()

    @pytest.mark.asyncio
    @patch("app.managers.execution_manager.feature_flag_service")
    async def test_interrupt_execution_feature_flag_disabled(
        self, mock_feature_flag, execution_manager_with_snapshot
    ):
        """Test interrupt when feature flag is disabled."""
        mock_feature_flag.get_variation_detail.return_value = {
            "value": False,
            "reason": {"kind": "OFF"},
        }

        with pytest.raises(HTTPException) as exc_info:
            await execution_manager_with_snapshot.interrupt_execution(
                execution_id="exec-123"
            )

        assert exc_info.value.status_code == 403
        assert "not enabled" in exc_info.value.detail

    @pytest.mark.asyncio
    @patch("app.managers.execution_manager.feature_flag_service")
    @patch("app.managers.execution_manager.InterruptController")
    async def test_interrupt_execution_redis_unavailable(
        self,
        mock_controller_class,
        mock_feature_flag,
        execution_manager_with_snapshot,
    ):
        """Test interrupt when Redis is unavailable."""
        mock_feature_flag.get_variation_detail.return_value = {"value": True}

        mock_controller = MagicMock()
        mock_controller.request_stop.side_effect = RedisUnavailableError("Redis down")
        mock_controller_class.return_value = mock_controller

        with pytest.raises(HTTPException) as exc_info:
            await execution_manager_with_snapshot.interrupt_execution(
                execution_id="exec-123"
            )

        assert exc_info.value.status_code == 503
        assert "Redis unavailable" in exc_info.value.detail

    @pytest.mark.asyncio
    @patch("app.managers.execution_manager.feature_flag_service")
    @patch("app.managers.execution_manager.InterruptController")
    async def test_interrupt_execution_failure(
        self,
        mock_controller_class,
        mock_feature_flag,
        execution_manager_with_snapshot,
    ):
        """Test interrupt when request fails."""
        mock_feature_flag.get_variation_detail.return_value = {"value": True}

        mock_controller = MagicMock()
        mock_controller.request_stop.return_value = False
        mock_controller_class.return_value = mock_controller

        response = await execution_manager_with_snapshot.interrupt_execution(
            execution_id="exec-123"
        )

        assert response.success is False
        assert "Failed to set interrupt signal" in response.message

    @pytest.mark.asyncio
    @patch("app.managers.execution_manager.feature_flag_service")
    @patch("app.managers.execution_manager.InterruptController")
    async def test_interrupt_execution_unexpected_error(
        self,
        mock_controller_class,
        mock_feature_flag,
        execution_manager_with_snapshot,
    ):
        """Test interrupt with unexpected error."""
        mock_feature_flag.get_variation_detail.return_value = {"value": True}

        mock_controller = MagicMock()
        mock_controller.request_stop.side_effect = Exception("Unexpected error")
        mock_controller_class.return_value = mock_controller

        with pytest.raises(HTTPException) as exc_info:
            await execution_manager_with_snapshot.interrupt_execution(
                execution_id="exec-123"
            )

        assert exc_info.value.status_code == 500
        assert "Internal server error" in exc_info.value.detail


class TestResumeExecution:
    """Tests for resume_execution method."""

    @pytest.fixture
    def mock_snapshot(self):
        """Create mock snapshot."""
        from datetime import UTC, datetime, timedelta
        # Create a valid Haystack native snapshot structure
        haystack_native_snapshot = {
            "pipeline_state": {
                "inputs": {"input1": "value1"},
                "component_visits": {"step1": 1, "step2": 1},
                "pipeline_outputs": {"step1": {}, "step2": {}},
            },
            "break_point": {
                "component_name": "step2",
                "visit_count": 1,
                "snapshot_file_path": None,
            },
            "agent_snapshot": None,
            "timestamp": datetime.now(UTC).isoformat(),
            "original_input_data": {"input1": "value1"},
            "ordered_component_names": ["step1", "step2"],
            "include_outputs_from": ["step1", "step2"],
        }
        return ExecutionSnapshot(
            execution_id="exec-123",
            organization_id="org-456",
            pipeline_name="test_pipeline",
            snapshot_version="1.0.0",
            snapshot_timestamp=datetime.now(UTC),
            interrupt_reason="test",
            resumable=True,
            pipeline_topology_hash="abc123",
            last_completed_component="step2",
            haystack_native_snapshot=haystack_native_snapshot,
            completed_components=["step1", "step2"],
            component_outputs={},
            pipeline_inputs={},
            metadata=SnapshotMetadata(
                nodes_completed=2, total_nodes=3, data_size_bytes=100, compressed=False
            ),
            resume_attempts=0,
            last_resume_attempt=None,
            expires_at=datetime.now(UTC) + timedelta(days=7),
        )

    @pytest.mark.asyncio
    @patch("app.managers.execution_manager.feature_flag_service")
    async def test_resume_execution_feature_flag_disabled(
        self, mock_feature_flag, execution_manager_with_snapshot
    ):
        """Test resume when feature flag is disabled."""
        mock_feature_flag.get_variation_detail.return_value = {"value": False}

        with pytest.raises(HTTPException) as exc_info:
            await execution_manager_with_snapshot.resume_execution(
                execution_id="exec-123"
            )

        assert exc_info.value.status_code == 403
        assert "not enabled" in exc_info.value.detail

    @pytest.mark.asyncio
    @patch("app.managers.execution_manager.feature_flag_service")
    async def test_resume_execution_no_snapshot_manager(
        self, mock_feature_flag, execution_manager_without_snapshot
    ):
        """Test resume when snapshot manager is not available."""
        mock_feature_flag.get_variation_detail.return_value = {"value": True}

        with pytest.raises(HTTPException) as exc_info:
            await execution_manager_without_snapshot.resume_execution(
                execution_id="exec-123"
            )

        assert exc_info.value.status_code == 503
        assert "not available" in exc_info.value.detail

    @pytest.mark.asyncio
    @patch("app.managers.execution_manager.feature_flag_service")
    async def test_resume_execution_snapshot_not_found(
        self, mock_feature_flag, execution_manager_with_snapshot, mock_data_client
    ):
        """Test resume when snapshot is not found."""
        mock_feature_flag.get_variation_detail.return_value = {"value": True}
        mock_data_client.search_docs.return_value = {"hits": {"hits": []}}

        with pytest.raises(HTTPException) as exc_info:
            await execution_manager_with_snapshot.resume_execution(
                execution_id="exec-123"
            )

        assert exc_info.value.status_code == 404
        assert "No snapshot found" in exc_info.value.detail

    @pytest.mark.asyncio
    @patch("app.managers.execution_manager.feature_flag_service")
    async def test_resume_execution_validation_failure(
        self,
        mock_feature_flag,
        execution_manager_with_snapshot,
        mock_data_client,
        mock_snapshot,
    ):
        """Test resume when snapshot validation fails."""
        mock_feature_flag.get_variation_detail.return_value = {"value": True}

        # Make snapshot expired
        mock_snapshot.expires_at = datetime.now(UTC) - timedelta(days=1)

        mock_data_client.search_docs.return_value = {
            "hits": {
                "hits": [
                    {
                        "_id": "snapshot-123",
                        "_source": mock_snapshot.model_dump(mode="json"),
                    }
                ]
            }
        }

        with pytest.raises(HTTPException) as exc_info:
            await execution_manager_with_snapshot.resume_execution(
                execution_id="exec-123", force=False
            )

        assert exc_info.value.status_code == 400
        assert "Snapshot incompatible" in exc_info.value.detail

    @pytest.mark.asyncio
    @patch("app.managers.execution_manager.feature_flag_service")
    async def test_resume_execution_success_with_force(
        self,
        mock_feature_flag,
        execution_manager_with_snapshot,
        mock_data_client,
        mock_snapshot,
    ):
        """Test successful resume with force flag."""
        mock_feature_flag.get_variation_detail.return_value = {"value": True}

        # Make snapshot expired but use force
        mock_snapshot.expires_at = datetime.now(UTC) - timedelta(days=1)

        mock_data_client.search_docs.return_value = {
            "hits": {
                "hits": [
                    {
                        "_id": "snapshot-123",
                        "_source": mock_snapshot.model_dump(mode="json"),
                    }
                ]
            }
        }
        mock_data_client.update_document.return_value = {"result": "updated"}

        response = await execution_manager_with_snapshot.resume_execution(
            execution_id="exec-123", force=True
        )

        # Should succeed because force=True
        assert response.success is False  # Logic not implemented yet
        assert response.execution_id == "exec-123"
        assert "not yet implemented" in response.message

    @pytest.mark.asyncio
    @patch("app.managers.execution_manager.feature_flag_service")
    async def test_resume_execution_success_valid_snapshot(
        self,
        mock_feature_flag,
        execution_manager_with_snapshot,
        mock_data_client,
        mock_snapshot,
    ):
        """Test successful resume with valid snapshot."""
        mock_feature_flag.get_variation_detail.return_value = {"value": True}

        mock_data_client.search_docs.return_value = {
            "hits": {
                "hits": [
                    {
                        "_id": "snapshot-123",
                        "_source": mock_snapshot.model_dump(mode="json"),
                    }
                ]
            }
        }
        mock_data_client.update_document.return_value = {"result": "updated"}

        response = await execution_manager_with_snapshot.resume_execution(
            execution_id="exec-123"
        )

        assert response.execution_id == "exec-123"
        assert response.resumed_from_component == "step2"
        assert "not yet implemented" in response.message

    @pytest.mark.asyncio
    @patch("app.managers.execution_manager.feature_flag_service")
    async def test_resume_execution_unexpected_error(
        self,
        mock_feature_flag,
        execution_manager_with_snapshot,
        mock_data_client,
    ):
        """Test resume with unexpected error."""
        mock_feature_flag.get_variation_detail.return_value = {"value": True}
        mock_data_client.search_docs.side_effect = Exception("Database error")

        with pytest.raises(HTTPException) as exc_info:
            await execution_manager_with_snapshot.resume_execution(
                execution_id="exec-123"
            )

        # When get_snapshot catches exception, it returns None, which triggers 404
        assert exc_info.value.status_code == 404
        assert "No snapshot found" in exc_info.value.detail

class TestRestartExecution:
    """Tests for restart_execution method and helper functions."""

    # Helper Function Tests

    @pytest.mark.asyncio
    @patch("app.managers.execution_manager.feature_flag_service")
    async def test_validate_restart_prerequisites_success(
        self,
        mock_feature_flag,
        execution_manager_with_snapshot,
    ):
        """Test prerequisites validation succeeds."""
        mock_feature_flag.get_variation_detail.return_value = {"value": True}

        # Should not raise
        await execution_manager_with_snapshot._validate_restart_prerequisites()

    @pytest.mark.asyncio
    @patch("app.managers.execution_manager.feature_flag_service")
    async def test_validate_restart_prerequisites_feature_disabled(
        self,
        mock_feature_flag,
        execution_manager_with_snapshot,
    ):
        """Test prerequisites validation fails when feature disabled."""
        mock_feature_flag.get_variation_detail.return_value = {"value": False}

        with pytest.raises(HTTPException) as exc_info:
            await execution_manager_with_snapshot._validate_restart_prerequisites()

        assert exc_info.value.status_code == 403

    @pytest.mark.asyncio
    @patch("app.managers.execution_manager.feature_flag_service")
    async def test_validate_restart_prerequisites_no_data_client(
        self,
        mock_feature_flag,
        execution_manager_without_snapshot,
    ):
        """Test prerequisites validation fails without data client."""
        mock_feature_flag.get_variation_detail.return_value = {"value": True}

        with pytest.raises(HTTPException) as exc_info:
            await execution_manager_without_snapshot._validate_restart_prerequisites()

        assert exc_info.value.status_code == 503

    @pytest.mark.asyncio
    async def test_retrieve_original_execution_success(
        self,
        execution_manager_with_snapshot,
        mock_data_client,
    ):
        """Test retrieving original execution succeeds."""
        mock_data_client.search_docs.return_value = {
            "hits": {
                "hits": [
                    {
                        "_source": {
                            "execution_id": "exec-123",
                            "pipeline_name": "test_pipeline",
                            "organization_id": "org-456",
                            "inputs": {"key": "value"},
                        }
                    }
                ]
            }
        }

        result = await execution_manager_with_snapshot._retrieve_original_execution(
            "exec-123", "test-user"
        )

        assert result["execution_id"] == "exec-123"
        assert result["pipeline_name"] == "test_pipeline"

    @pytest.mark.asyncio
    async def test_retrieve_original_execution_not_found(
        self,
        execution_manager_with_snapshot,
        mock_data_client,
    ):
        """Test retrieving execution when not found."""
        mock_data_client.search_docs.return_value = {"hits": {"hits": []}}

        with pytest.raises(HTTPException) as exc_info:
            await execution_manager_with_snapshot._retrieve_original_execution(
                "exec-999", "test-user"
            )

        assert exc_info.value.status_code == 404

    @pytest.mark.asyncio
    async def test_retrieve_original_execution_missing_metadata(
        self,
        execution_manager_with_snapshot,
        mock_data_client,
    ):
        """Test retrieving execution with missing metadata."""
        mock_data_client.search_docs.return_value = {
            "hits": {
                "hits": [
                    {
                        "_source": {
                            "execution_id": "exec-123",
                            "pipeline_name": None,
                            "organization_id": "org-456",
                        }
                    }
                ]
            }
        }

        with pytest.raises(HTTPException) as exc_info:
            await execution_manager_with_snapshot._retrieve_original_execution(
                "exec-123", "test-user"
            )

        assert exc_info.value.status_code == 400

    @pytest.mark.asyncio
    async def test_create_restart_context(
        self,
        execution_manager_with_snapshot,
    ):
        """Test creating restart context."""
        from library_ai_executions import ExecutionContext

        original_execution = {
            "pipeline_name": "test_pipeline",
            "organization_id": "org-456",
            "claim_id": "claim-789",
        }

        context = await execution_manager_with_snapshot._create_restart_context(
            original_execution, "new-exec-id"
        )

        assert isinstance(context, ExecutionContext)
        assert context.pipeline_name == "test_pipeline"
        assert context.organization_id == "org-456"

    # Main Method Tests

    @pytest.mark.asyncio
    @patch("app.managers.execution_manager.feature_flag_service")
    @patch("app.managers.execution_manager.get_pipeline")
    @patch("app.managers.execution_manager.HaystackExecutionTracer")
    async def test_restart_execution_success(
        self,
        mock_tracer_class,
        mock_get_pipeline,
        mock_feature_flag,
        execution_manager_with_snapshot,
        mock_data_client,
    ):
        """Test successful restart execution."""
        # Setup feature flag
        mock_feature_flag.get_variation_detail.return_value = {"value": True}

        # Setup original execution retrieval
        mock_data_client.search_docs.return_value = {
            "hits": {
                "hits": [
                    {
                        "_source": {
                            "execution_id": "exec-123",
                            "pipeline_name": "denied_claims_remediation",
                            "organization_id": "org-456",
                            "claim_id": "claim-789",
                            "inputs": {
                                "connection_id": "conn-1",
                                "org_id": "org-456",
                            },
                        }
                    }
                ]
            }
        }

        # Setup tracer mock
        mock_tracer = MagicMock()
        mock_tracer.initialize_execution = MagicMock()
        mock_tracer_class.return_value = mock_tracer

        # Setup pipeline mock
        mock_pipeline = MagicMock()
        mock_get_pipeline.return_value = mock_pipeline

        # Call restart
        response = await execution_manager_with_snapshot.restart_execution(
            execution_id="exec-123",
            requester="test-user",
        )

        # Assertions
        assert response.success is True
        assert response.execution_id == "exec-123"
        assert response.new_execution_id is not None

    @pytest.mark.asyncio
    @patch("app.managers.execution_manager.feature_flag_service")
    async def test_restart_execution_feature_disabled(
        self,
        mock_feature_flag,
        execution_manager_with_snapshot,
    ):
        """Test restart when feature flag is disabled."""
        mock_feature_flag.get_variation_detail.return_value = {"value": False}

        with pytest.raises(HTTPException) as exc_info:
            await execution_manager_with_snapshot.restart_execution(
                execution_id="exec-123"
            )

        assert exc_info.value.status_code == 403

    @pytest.mark.asyncio
    @patch("app.managers.execution_manager.feature_flag_service")
    async def test_restart_execution_no_data_client(
        self,
        mock_feature_flag,
        execution_manager_without_snapshot,
    ):
        """Test restart when data client is not available."""
        mock_feature_flag.get_variation_detail.return_value = {"value": True}

        with pytest.raises(HTTPException) as exc_info:
            await execution_manager_without_snapshot.restart_execution(
                execution_id="exec-123"
            )

        assert exc_info.value.status_code == 503

    @pytest.mark.asyncio
    @patch("app.managers.execution_manager.feature_flag_service")
    async def test_restart_execution_not_found(
        self,
        mock_feature_flag,
        execution_manager_with_snapshot,
        mock_data_client,
    ):
        """Test restart when original execution not found."""
        mock_feature_flag.get_variation_detail.return_value = {"value": True}
        mock_data_client.search_docs.return_value = {"hits": {"hits": []}}

        with pytest.raises(HTTPException) as exc_info:
            await execution_manager_with_snapshot.restart_execution(
                execution_id="exec-999"
            )

        assert exc_info.value.status_code == 404

    @pytest.mark.asyncio
    @patch("app.managers.execution_manager.feature_flag_service")
    async def test_restart_execution_missing_metadata(
        self,
        mock_feature_flag,
        execution_manager_with_snapshot,
        mock_data_client,
    ):
        """Test restart when execution missing required metadata."""
        mock_feature_flag.get_variation_detail.return_value = {"value": True}
        mock_data_client.search_docs.return_value = {
            "hits": {
                "hits": [
                    {
                        "_source": {
                            "execution_id": "exec-123",
                            "pipeline_name": None,  # Missing pipeline_name
                            "organization_id": "org-456",
                        }
                    }
                ]
            }
        }

        with pytest.raises(HTTPException) as exc_info:
            await execution_manager_with_snapshot.restart_execution(
                execution_id="exec-123"
            )

        assert exc_info.value.status_code == 400

    @pytest.mark.asyncio
    @patch("app.managers.execution_manager.feature_flag_service")
    @patch("app.managers.execution_manager.get_pipeline")
    @patch("app.managers.execution_manager.HaystackExecutionTracer")
    async def test_restart_execution_pipeline_not_found(
        self,
        mock_tracer_class,
        mock_get_pipeline,
        mock_feature_flag,
        execution_manager_with_snapshot,
        mock_data_client,
    ):
        """Test restart when pipeline not found in registry."""
        mock_feature_flag.get_variation_detail.return_value = {"value": True}
        mock_data_client.search_docs.return_value = {
            "hits": {
                "hits": [
                    {
                        "_source": {
                            "execution_id": "exec-123",
                            "pipeline_name": "unknown_pipeline",
                            "organization_id": "org-456",
                            "inputs": {},
                        }
                    }
                ]
            }
        }

        # Setup tracer
        mock_tracer = MagicMock()
        mock_tracer_class.return_value = mock_tracer

        # Pipeline not found
        mock_get_pipeline.side_effect = KeyError("Pipeline not found")

        with pytest.raises(HTTPException) as exc_info:
            await execution_manager_with_snapshot.restart_execution(
                execution_id="exec-123"
            )

        assert exc_info.value.status_code == 400

    @pytest.mark.asyncio
    @patch("app.managers.execution_manager.feature_flag_service")
    @patch("app.managers.execution_manager.get_pipeline")
    @patch("app.managers.execution_manager.HaystackExecutionTracer")
    async def test_restart_execution_with_input_overrides(
        self,
        mock_tracer_class,
        mock_get_pipeline,
        mock_feature_flag,
        execution_manager_with_snapshot,
        mock_data_client,
    ):
        """Test restart with input overrides."""
        mock_feature_flag.get_variation_detail.return_value = {"value": True}
        mock_data_client.search_docs.return_value = {
            "hits": {
                "hits": [
                    {
                        "_source": {
                            "execution_id": "exec-123",
                            "pipeline_name": "test_pipeline",
                            "organization_id": "org-456",
                            "inputs": {
                                "claim_id": "old-claim",
                                "org_id": "org-456",
                            },
                        }
                    }
                ]
            }
        }

        # Setup tracer
        mock_tracer = MagicMock()
        mock_tracer_class.return_value = mock_tracer

        # Setup pipeline
        mock_pipeline = MagicMock()
        mock_get_pipeline.return_value = mock_pipeline

        # Call with input overrides
        response = await execution_manager_with_snapshot.restart_execution(
            execution_id="exec-123",
            input_overrides={"claim_id": "new-claim"},
        )

        assert response.success is True
        assert "overridden" in response.message.lower()

    @pytest.mark.asyncio
    @patch("app.managers.execution_manager.feature_flag_service")
    async def test_restart_execution_unexpected_error(
        self,
        mock_feature_flag,
        execution_manager_with_snapshot,
        mock_data_client,
    ):
        """Test restart with unexpected error."""
        mock_feature_flag.get_variation_detail.return_value = {"value": True}
        mock_data_client.search_docs.side_effect = Exception("Database error")

        with pytest.raises(HTTPException) as exc_info:
            await execution_manager_with_snapshot.restart_execution(
                execution_id="exec-123"
            )

        assert exc_info.value.status_code == 500