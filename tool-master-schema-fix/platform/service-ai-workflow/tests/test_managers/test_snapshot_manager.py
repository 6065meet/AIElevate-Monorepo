"""Tests for SnapshotManager."""

from datetime import UTC, datetime, timedelta
from unittest.mock import AsyncMock, MagicMock

import pytest
from library_ai_data_client.data_service_client import DataServiceUnavailable

from app.managers.snapshot_manager import SnapshotManager, SnapshotRetrievalError
from app.models.executions import ExecutionSnapshot, SnapshotMetadata


@pytest.fixture
def mock_data_client():
    """Create mock data service client."""
    client = MagicMock()
    client.create_document = AsyncMock()
    client.search_docs = AsyncMock()
    client.update_document = AsyncMock()
    return client


@pytest.fixture
def snapshot_manager(mock_data_client):
    """Create snapshot manager with mock client."""
    return SnapshotManager(
        data_client=mock_data_client,
        snapshot_ttl_days=7,
        snapshot_version="1.0.0",
    )


@pytest.fixture
def sample_snapshot_data():
    """Sample snapshot data for testing."""
    return {
        "execution_id": "exec-123",
        "organization_id": "org-456",
        "pipeline_name": "test_pipeline",
        "completed_components": ["step1", "step2"],
        "component_outputs": {
            "step1": {"result": "data1"},
            "step2": {"result": "data2"},
        },
        "pipeline_inputs": {"input1": "value1"},
        "interrupt_reason": "user_requested",
        "claim_id": "claim-789",
        "last_completed_component": "step2",
    }


class TestSnapshotManagerInit:
    """Tests for SnapshotManager initialization."""

    def test_init_with_defaults(self, mock_data_client):
        """Test initialization with default values."""
        manager = SnapshotManager(mock_data_client)
        assert manager.data_client == mock_data_client
        assert manager.snapshot_ttl_days == 7
        assert manager.snapshot_version == "1.0.0"

    def test_init_with_custom_values(self, mock_data_client):
        """Test initialization with custom values."""
        manager = SnapshotManager(
            mock_data_client, snapshot_ttl_days=14, snapshot_version="2.0.0"
        )
        assert manager.snapshot_ttl_days == 14
        assert manager.snapshot_version == "2.0.0"


class TestSnapshotManagerPrivateMethods:
    """Tests for private utility methods."""

    def test_calculate_pipeline_hash_deterministic(self, snapshot_manager):
        """Test that pipeline hash is deterministic."""
        completed = ["step1", "step2"]

        hash1 = snapshot_manager._calculate_pipeline_hash(completed)
        hash2 = snapshot_manager._calculate_pipeline_hash(completed)

        assert hash1 == hash2
        assert len(hash1) == 16  # SHA256 truncated to 16 chars

    def test_calculate_pipeline_hash_different_order(self, snapshot_manager):
        """Test that different order produces different hash."""
        hash1 = snapshot_manager._calculate_pipeline_hash(["step1", "step2"])
        hash2 = snapshot_manager._calculate_pipeline_hash(["step2", "step1"])

        assert hash1 != hash2

    def test_calculate_data_size(self, snapshot_manager):
        """Test data size calculation."""
        data = {"key1": "value1", "key2": {"nested": "data"}}
        size = snapshot_manager._calculate_data_size(data)

        assert size > 0
        assert isinstance(size, int)

    def test_calculate_data_size_empty(self, snapshot_manager):
        """Test data size for empty dict."""
        size = snapshot_manager._calculate_data_size({})
        assert size > 0  # JSON "{}" still has size

    def test_calculate_data_size_error_handling(self, snapshot_manager):
        """Test data size calculation with non-serializable data."""

        # Create object that can't be JSON serialized
        class NonSerializable:
            pass

        data = {"obj": NonSerializable()}
        size = snapshot_manager._calculate_data_size(data)
        # Should return 0 or handle gracefully due to exception handling
        assert size == 0


class TestCreateSnapshot:
    """Tests for create_snapshot method."""

    @pytest.mark.asyncio
    async def test_create_snapshot_success(
        self, snapshot_manager, mock_data_client, sample_snapshot_data
    ):
        """Test successful snapshot creation."""
        mock_data_client.create_document.return_value = {
            "doc_id": "snapshot-abc",
            "_id": "snapshot-abc",
        }

        success, snapshot_id = await snapshot_manager.create_snapshot(
            **sample_snapshot_data
        )

        assert success is True
        assert snapshot_id == "snapshot-abc"
        assert mock_data_client.create_document.call_count == 1

        # Verify the snapshot data structure
        call_args = mock_data_client.create_document.call_args
        snapshot_dict = call_args[0][1]
        assert snapshot_dict["execution_id"] == "exec-123"
        assert snapshot_dict["organization_id"] == "org-456"
        assert snapshot_dict["pipeline_name"] == "test_pipeline"
        assert len(snapshot_dict["completed_components"]) == 2

    @pytest.mark.asyncio
    async def test_create_snapshot_data_service_unavailable(
        self, snapshot_manager, mock_data_client, sample_snapshot_data
    ):
        """Test snapshot creation when data service is unavailable."""
        mock_data_client.create_document.side_effect = DataServiceUnavailable(
            "Service down"
        )

        success, snapshot_id = await snapshot_manager.create_snapshot(
            **sample_snapshot_data
        )

        assert success is False
        assert snapshot_id is None

    @pytest.mark.asyncio
    async def test_create_snapshot_generic_exception(
        self, snapshot_manager, mock_data_client, sample_snapshot_data
    ):
        """Test snapshot creation with generic exception."""
        mock_data_client.create_document.side_effect = Exception("Unexpected error")

        success, snapshot_id = await snapshot_manager.create_snapshot(
            **sample_snapshot_data
        )

        assert success is False
        assert snapshot_id is None

    @pytest.mark.asyncio
    async def test_create_snapshot_non_resumable(
        self, snapshot_manager, mock_data_client, sample_snapshot_data
    ):
        """Test creating a non-resumable snapshot."""
        mock_data_client.create_document.return_value = {"doc_id": "snapshot-xyz"}
        sample_snapshot_data["resumable"] = False

        success, snapshot_id = await snapshot_manager.create_snapshot(
            **sample_snapshot_data
        )

        assert success is True
        call_args = mock_data_client.create_document.call_args
        snapshot_dict = call_args[0][1]
        assert snapshot_dict["resumable"] is False

    @pytest.mark.asyncio
    async def test_create_snapshot_relational(
        self, mock_data_client, sample_snapshot_data, monkeypatch
    ):
        """Relational mode writes snapshot rows to execution_snapshot."""
        relational_client = AsyncMock()
        relational_client.create_row.return_value = {"id": "snapshot-row-1"}
        monkeypatch.setattr(
            "app.managers.snapshot_manager.use_relational_db",
            AsyncMock(return_value=True),
        )
        manager = SnapshotManager(
            mock_data_client,
            relational_client=relational_client,
        )

        success, snapshot_id = await manager.create_snapshot(**sample_snapshot_data)

        assert success is True
        assert snapshot_id == "snapshot-row-1"
        relational_client.create_row.assert_awaited_once()
        table, row = relational_client.create_row.await_args.args
        assert table == "execution_snapshot"
        assert row["execution_id"] == "exec-123"
        assert row["organization_id"] == "org-456"
        assert row["pipeline_inputs"] == {"input1": "value1"}
        assert row["snapshot_metadata"]["nodes_completed"] == 2
        assert row["payload"]["pipeline_inputs"] == {"input1": "value1"}
        mock_data_client.create_document.assert_not_called()

    @pytest.mark.asyncio
    async def test_create_snapshot_uses_native_snapshot_component_count(
        self, snapshot_manager, mock_data_client, sample_snapshot_data
    ):
        """Native Haystack snapshots define the total component count."""
        mock_data_client.create_document.return_value = {"doc_id": "snapshot-xyz"}

        success, _ = await snapshot_manager.create_snapshot(
            **sample_snapshot_data,
            haystack_native_snapshot={"ordered_component_names": ["a", "b", "c", "d"]},
        )

        assert success is True
        snapshot_dict = mock_data_client.create_document.await_args.args[1]
        assert snapshot_dict["metadata"]["total_nodes"] == 4


class TestGetSnapshot:
    """Tests for get_snapshot method."""

    @pytest.mark.asyncio
    async def test_get_snapshot_success(self, snapshot_manager, mock_data_client):
        """Test successful snapshot retrieval."""
        mock_data_client.search_docs.return_value = {
            "hits": {
                "hits": [
                    {
                        "_id": "snapshot-123",
                        "_source": {
                            "execution_id": "exec-123",
                            "organization_id": "org-456",
                            "pipeline_name": "test_pipeline",
                            "snapshot_version": "1.0.0",
                            "snapshot_timestamp": datetime.now(UTC).isoformat(),
                            "interrupt_reason": "test",
                            "resumable": True,
                            "pipeline_topology_hash": "abc123",
                            "completed_components": ["step1"],
                            "component_outputs": {},
                            "pipeline_inputs": {},
                            "metadata": {
                                "nodes_completed": 1,
                                "total_nodes": 2,
                                "data_size_bytes": 100,
                                "compressed": False,
                            },
                            "resume_attempts": 0,
                            "last_resume_attempt": None,
                            "expires_at": (
                                datetime.now(UTC) + timedelta(days=7)
                            ).isoformat(),
                        },
                    }
                ]
            }
        }

        snapshot = await snapshot_manager.get_snapshot("exec-123", "org-456")

        assert snapshot is not None
        assert snapshot.execution_id == "exec-123"
        assert snapshot.organization_id == "org-456"
        assert mock_data_client.search_docs.call_count == 1

    @pytest.mark.asyncio
    async def test_get_snapshot_relational(
        self, mock_data_client, sample_snapshot_data, monkeypatch
    ):
        """Relational mode hydrates snapshots from execution_snapshot rows."""
        relational_client = AsyncMock()
        snapshot_payload = {
            **sample_snapshot_data,
            "snapshot_version": "1.0.0",
            "snapshot_timestamp": datetime.now(UTC).isoformat(),
            "interrupt_reason": "test",
            "resumable": True,
            "pipeline_topology_hash": "abc123",
            "metadata": {
                "nodes_completed": 2,
                "total_nodes": 2,
                "data_size_bytes": 100,
                "compressed": False,
            },
            "resume_attempts": 0,
            "last_resume_attempt": None,
            "expires_at": (datetime.now(UTC) + timedelta(days=7)).isoformat(),
        }
        relational_client.query_table.return_value = {
            "items": [{"id": "snapshot-row-1", "payload": snapshot_payload}]
        }
        monkeypatch.setattr(
            "app.managers.snapshot_manager.use_relational_db",
            AsyncMock(return_value=True),
        )
        manager = SnapshotManager(
            mock_data_client,
            relational_client=relational_client,
        )

        snapshot = await manager.get_snapshot("exec-123", "org-456")

        assert snapshot is not None
        assert snapshot.execution_id == "exec-123"
        assert snapshot.pipeline_inputs == {"input1": "value1"}
        relational_client.query_table.assert_awaited_once()
        mock_data_client.search_docs.assert_not_called()

    @pytest.mark.asyncio
    async def test_get_snapshot_not_found(self, snapshot_manager, mock_data_client):
        """Test snapshot retrieval when not found."""
        mock_data_client.search_docs.return_value = {"hits": {"hits": []}}

        snapshot = await snapshot_manager.get_snapshot("exec-999", "org-456")

        assert snapshot is None

    @pytest.mark.asyncio
    async def test_get_snapshot_data_service_unavailable(
        self, snapshot_manager, mock_data_client
    ):
        """Test snapshot retrieval when data service is unavailable."""
        mock_data_client.search_docs.side_effect = DataServiceUnavailable(
            "Service down"
        )

        with pytest.raises(SnapshotRetrievalError, match="Data service unavailable"):
            await snapshot_manager.get_snapshot("exec-123", "org-456")

    @pytest.mark.asyncio
    async def test_get_snapshot_generic_exception(
        self, snapshot_manager, mock_data_client
    ):
        """Test snapshot retrieval with generic exception."""
        mock_data_client.search_docs.side_effect = Exception("Unexpected error")

        with pytest.raises(SnapshotRetrievalError, match="Snapshot lookup failed"):
            await snapshot_manager.get_snapshot("exec-123", "org-456")


class TestValidateSnapshotCompatibility:
    """Tests for validate_snapshot_compatibility method."""

    @pytest.fixture
    def valid_snapshot(self):
        """Create a valid snapshot for testing."""
        return ExecutionSnapshot(
            execution_id="exec-123",
            organization_id="org-456",
            pipeline_name="test_pipeline",
            snapshot_version="1.0.0",
            snapshot_timestamp=datetime.now(UTC),
            interrupt_reason="test",
            resumable=True,
            pipeline_topology_hash="abc123",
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
    async def test_validate_snapshot_success(self, snapshot_manager, valid_snapshot):
        """Test successful snapshot validation."""
        is_valid, error_msg = await snapshot_manager.validate_snapshot_compatibility(
            valid_snapshot
        )

        assert is_valid is True
        assert error_msg == ""

    @pytest.mark.asyncio
    async def test_validate_snapshot_not_resumable(
        self, snapshot_manager, valid_snapshot
    ):
        """Test validation fails for non-resumable snapshot."""
        valid_snapshot.resumable = False

        is_valid, error_msg = await snapshot_manager.validate_snapshot_compatibility(
            valid_snapshot
        )

        assert is_valid is False
        assert "non-resumable" in error_msg

    @pytest.mark.asyncio
    async def test_validate_snapshot_expired(self, snapshot_manager, valid_snapshot):
        """Test validation fails for expired snapshot."""
        valid_snapshot.expires_at = datetime.now(UTC) - timedelta(days=1)

        is_valid, error_msg = await snapshot_manager.validate_snapshot_compatibility(
            valid_snapshot
        )

        assert is_valid is False
        assert "expired" in error_msg

    @pytest.mark.asyncio
    async def test_validate_snapshot_version_mismatch_minor(
        self, snapshot_manager, valid_snapshot
    ):
        """Test validation succeeds with minor version mismatch."""
        valid_snapshot.snapshot_version = "1.1.0"  # Minor version different

        is_valid, error_msg = await snapshot_manager.validate_snapshot_compatibility(
            valid_snapshot
        )

        # Should pass - same major version
        assert is_valid is True

    @pytest.mark.asyncio
    async def test_validate_snapshot_version_mismatch_major(
        self, snapshot_manager, valid_snapshot
    ):
        """Test validation fails with major version mismatch."""
        valid_snapshot.snapshot_version = "2.0.0"  # Major version different

        is_valid, error_msg = await snapshot_manager.validate_snapshot_compatibility(
            valid_snapshot
        )

        assert is_valid is False
        assert "Incompatible snapshot version" in error_msg

    @pytest.mark.asyncio
    async def test_validate_snapshot_topology_match(
        self, snapshot_manager, valid_snapshot
    ):
        """Test validation with matching pipeline topology."""
        # Current pipeline has same completed components
        current_components = ["step1", "step2"]

        is_valid, error_msg = await snapshot_manager.validate_snapshot_compatibility(
            valid_snapshot, current_components
        )

        assert is_valid is True

    @pytest.mark.asyncio
    async def test_validate_snapshot_topology_mismatch(
        self, snapshot_manager, valid_snapshot
    ):
        """Test validation fails with topology mismatch."""
        current_components = ["step1", "step3", "step2"]  # Different order

        is_valid, error_msg = await snapshot_manager.validate_snapshot_compatibility(
            valid_snapshot, current_components
        )

        assert is_valid is False
        assert "topology has changed" in error_msg

    @pytest.mark.asyncio
    async def test_validate_snapshot_exception(
        self, snapshot_manager, valid_snapshot, monkeypatch
    ):
        """Unexpected validation errors return a validation error message."""
        monkeypatch.setattr(
            snapshot_manager,
            "_calculate_pipeline_hash",
            MagicMock(side_effect=RuntimeError("hash failed")),
        )

        is_valid, error_msg = await snapshot_manager.validate_snapshot_compatibility(
            valid_snapshot, ["step1"]
        )

        assert is_valid is False
        assert error_msg == "Validation error: hash failed"


class TestIncrementResumeAttempts:
    """Tests for increment_resume_attempts method."""

    @pytest.mark.asyncio
    async def test_increment_resume_attempts_success(
        self, snapshot_manager, mock_data_client
    ):
        """Test successful increment of resume attempts."""
        # Mock get_snapshot call
        mock_snapshot_data = {
            "execution_id": "exec-123",
            "organization_id": "org-456",
            "pipeline_name": "test_pipeline",
            "snapshot_version": "1.0.0",
            "snapshot_timestamp": datetime.now(UTC).isoformat(),
            "interrupt_reason": "test",
            "resumable": True,
            "pipeline_topology_hash": "abc123",
            "completed_components": ["step1"],
            "component_outputs": {},
            "pipeline_inputs": {},
            "metadata": {
                "nodes_completed": 1,
                "total_nodes": 2,
                "data_size_bytes": 100,
                "compressed": False,
            },
            "resume_attempts": 2,
            "last_resume_attempt": None,
            "expires_at": (datetime.now(UTC) + timedelta(days=7)).isoformat(),
        }

        mock_data_client.search_docs.return_value = {
            "hits": {
                "hits": [
                    {
                        "_id": "snapshot-123",
                        "_source": mock_snapshot_data,
                    }
                ]
            }
        }
        mock_data_client.update_document.return_value = {"result": "updated"}

        success = await snapshot_manager.increment_resume_attempts(
            "exec-123", "org-456"
        )

        assert success is True
        assert mock_data_client.update_document.call_count == 1

        # Verify update data
        call_args = mock_data_client.update_document.call_args
        update_data = call_args[0][2]
        assert update_data["resume_attempts"] == 3

    @pytest.mark.asyncio
    async def test_increment_resume_attempts_relational(
        self, mock_data_client, monkeypatch
    ):
        """Relational mode updates both row fields and snapshot payload."""
        relational_client = AsyncMock()
        snapshot_payload = {
            "execution_id": "exec-123",
            "organization_id": "org-456",
            "pipeline_name": "test_pipeline",
            "snapshot_version": "1.0.0",
            "snapshot_timestamp": datetime.now(UTC).isoformat(),
            "interrupt_reason": "test",
            "resumable": True,
            "pipeline_topology_hash": "abc123",
            "completed_components": ["step1"],
            "component_outputs": {},
            "pipeline_inputs": {"input": "value"},
            "metadata": {
                "nodes_completed": 1,
                "total_nodes": 2,
                "data_size_bytes": 100,
                "compressed": False,
            },
            "resume_attempts": 2,
            "last_resume_attempt": None,
            "expires_at": (datetime.now(UTC) + timedelta(days=7)).isoformat(),
        }
        relational_client.query_table.return_value = {
            "items": [{"id": "snapshot-row-1", "payload": snapshot_payload}]
        }
        monkeypatch.setattr(
            "app.managers.snapshot_manager.use_relational_db",
            AsyncMock(return_value=True),
        )
        manager = SnapshotManager(
            mock_data_client,
            relational_client=relational_client,
        )

        success = await manager.increment_resume_attempts("exec-123", "org-456")

        assert success is True
        relational_client.update_row.assert_awaited_once()
        table, row_id, update_data = relational_client.update_row.await_args.args
        assert table == "execution_snapshot"
        assert row_id == "snapshot-row-1"
        assert update_data["resume_attempts"] == 3
        assert update_data["payload"]["resume_attempts"] == 3
        mock_data_client.update_document.assert_not_called()

    @pytest.mark.asyncio
    async def test_increment_resume_attempts_relational_missing_row(
        self, mock_data_client, monkeypatch
    ):
        """Relational increment returns False when the row disappears."""
        relational_client = AsyncMock()
        snapshot_payload = {
            "execution_id": "exec-123",
            "organization_id": "org-456",
            "pipeline_name": "test_pipeline",
            "snapshot_version": "1.0.0",
            "snapshot_timestamp": datetime.now(UTC).isoformat(),
            "interrupt_reason": "test",
            "resumable": True,
            "pipeline_topology_hash": "abc123",
            "completed_components": ["step1"],
            "component_outputs": {},
            "pipeline_inputs": {"input": "value"},
            "metadata": {
                "nodes_completed": 1,
                "total_nodes": 2,
                "data_size_bytes": 100,
                "compressed": False,
            },
            "resume_attempts": 2,
            "last_resume_attempt": None,
            "expires_at": (datetime.now(UTC) + timedelta(days=7)).isoformat(),
        }
        relational_client.query_table.side_effect = [
            {"items": [{"id": "snapshot-row-1", "payload": snapshot_payload}]},
            {"items": []},
        ]
        monkeypatch.setattr(
            "app.managers.snapshot_manager.use_relational_db",
            AsyncMock(return_value=True),
        )
        manager = SnapshotManager(
            mock_data_client,
            relational_client=relational_client,
        )

        success = await manager.increment_resume_attempts("exec-123", "org-456")

        assert success is False
        relational_client.update_row.assert_not_called()

    def test_snapshot_payload_from_row_without_payload(self):
        """Relational rows without a payload are reconstructed from columns."""
        row = {
            "id": "snapshot-row-1",
            "execution_id": "exec-123",
            "organization_id": "org-456",
            "pipeline_name": "pipe",
            "pipeline_inputs": {"org_id": "org-456"},
            "snapshot_metadata": {"nodes_completed": 1},
        }

        payload = SnapshotManager._snapshot_payload_from_row(row)

        assert payload["execution_id"] == "exec-123"
        assert payload["organization_id"] == "org-456"
        assert payload["pipeline_inputs"] == {"org_id": "org-456"}
        assert payload["metadata"] == {"nodes_completed": 1}

    @pytest.mark.asyncio
    async def test_increment_resume_attempts_snapshot_not_found(
        self, snapshot_manager, mock_data_client
    ):
        """Test increment when snapshot not found."""
        mock_data_client.search_docs.return_value = {"hits": {"hits": []}}

        success = await snapshot_manager.increment_resume_attempts(
            "exec-999", "org-456"
        )

        assert success is False
        assert mock_data_client.update_document.call_count == 0

    @pytest.mark.asyncio
    async def test_increment_resume_attempts_es_row_disappears(
        self, snapshot_manager, mock_data_client
    ):
        """ES increment returns False when the second lookup has no hits."""
        snapshot_payload = {
            "execution_id": "exec-123",
            "organization_id": "org-456",
            "pipeline_name": "test_pipeline",
            "snapshot_version": "1.0.0",
            "snapshot_timestamp": datetime.now(UTC).isoformat(),
            "interrupt_reason": "test",
            "resumable": True,
            "pipeline_topology_hash": "abc123",
            "completed_components": ["step1"],
            "component_outputs": {},
            "pipeline_inputs": {},
            "metadata": {
                "nodes_completed": 1,
                "total_nodes": 1,
                "data_size_bytes": 1,
                "compressed": False,
            },
            "resume_attempts": 0,
            "last_resume_attempt": None,
            "expires_at": (datetime.now(UTC) + timedelta(days=1)).isoformat(),
        }
        mock_data_client.search_docs.side_effect = [
            {"hits": {"hits": [{"_id": "snapshot-1", "_source": snapshot_payload}]}},
            {"hits": {"hits": []}},
        ]

        success = await snapshot_manager.increment_resume_attempts(
            "exec-123", "org-456"
        )

        assert success is False
        mock_data_client.update_document.assert_not_called()

    @pytest.mark.asyncio
    async def test_increment_resume_attempts_exception(
        self, snapshot_manager, mock_data_client
    ):
        """Test increment with exception."""
        mock_data_client.search_docs.side_effect = Exception("Database error")

        success = await snapshot_manager.increment_resume_attempts(
            "exec-123", "org-456"
        )

        assert success is False

    @pytest.mark.asyncio
    async def test_increment_resume_attempts_handles_snapshot_retrieval_error(
        self, snapshot_manager, mock_data_client
    ):
        """Test increment returns False when snapshot retrieval fails."""
        mock_data_client.search_docs.side_effect = DataServiceUnavailable(
            "Service down"
        )

        success = await snapshot_manager.increment_resume_attempts(
            "exec-123", "org-456"
        )

        assert success is False
        assert mock_data_client.update_document.call_count == 0
