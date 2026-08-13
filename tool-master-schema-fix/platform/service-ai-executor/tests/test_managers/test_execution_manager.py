"""Unit tests for executor ExecutionManager resume/restart methods."""

from __future__ import annotations

from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi import HTTPException

from app.managers.execution_manager import ExecutionManager
from app.models.executions import RestartResponse, ResumeResponse


def _make_manager() -> ExecutionManager:
    data_client = MagicMock()
    redis_client = MagicMock()
    return ExecutionManager(
        data_client=data_client,
        redis_client=redis_client,
    )


async def _make_execution(organization_id: str = "org-1") -> MagicMock:
    execution = MagicMock()
    execution.organization_id = organization_id
    execution.connection_id = "conn-1"
    return execution


def _make_dispatch(accepted: bool = True, reason: str = "") -> MagicMock:
    dispatch = MagicMock()
    dispatch.accepted = accepted
    dispatch.reason = reason
    record = MagicMock()
    record.owner_token = "owner-token-123"
    dispatch.record = record
    return dispatch


def _make_response(status_code: int, json_data: dict | None = None) -> MagicMock:
    response = MagicMock()
    response.status_code = status_code
    if json_data is not None:
        response.json.return_value = json_data
    response.text = "error"
    return response


class TestResumeExecution:
    """Tests for ExecutionManager.resume_execution (executor side)."""

    @pytest.mark.asyncio
    @patch("app.managers.execution_manager.settings")
    @patch("app.managers.workflow_manager.workflow_manager")
    async def test_resume_execution_success(
        self, mock_wf_manager: MagicMock, mock_settings: MagicMock
    ) -> None:
        """Test successful resume via workflow service."""
        manager = _make_manager()
        mock_settings.SERVICE_NAME = "service-ai-executor"

        mock_execution = await _make_execution()
        manager.get_execution = AsyncMock(return_value=mock_execution)

        mock_wf_manager.initialize = AsyncMock()
        mock_wf_manager.runtime_coordinator = MagicMock()
        mock_wf_manager.runtime_coordinator.claim_queued = AsyncMock(
            return_value=_make_dispatch()
        )
        mock_wf_manager.runtime_coordinator.mark_dispatched = AsyncMock(
            return_value=_make_dispatch()
        )
        mock_wf_manager.api_client.post = AsyncMock(
            return_value=_make_response(
                200,
                {
                    "success": True,
                    "message": "Execution resumed successfully",
                    "execution_id": "exec-123",
                    "new_execution_id": "exec-456",
                },
            )
        )

        result = await manager.resume_execution(
            execution_id="exec-123",
            force=False,
            requester="test-user",
        )

        assert isinstance(result, ResumeResponse)
        assert result.success is True
        mock_wf_manager.runtime_coordinator.claim_queued.assert_called_once()
        mock_wf_manager.runtime_coordinator.mark_dispatched.assert_called_once()
        mock_wf_manager.api_client.post.assert_called_once()

    @pytest.mark.asyncio
    @patch("app.managers.execution_manager.settings")
    @patch("app.managers.workflow_manager.workflow_manager")
    async def test_resume_execution_execution_not_found(
        self, mock_wf_manager: MagicMock, mock_settings: MagicMock
    ) -> None:
        """Test resume raises 404 when execution not found."""
        manager = _make_manager()
        mock_settings.SERVICE_NAME = "service-ai-executor"
        manager.get_execution = AsyncMock(
            side_effect=HTTPException(status_code=404, detail="Execution not found")
        )

        with pytest.raises(HTTPException) as exc_info:
            await manager.resume_execution(execution_id="exec-999")
        assert exc_info.value.status_code == 404

    @pytest.mark.asyncio
    @patch("app.managers.execution_manager.settings")
    @patch("app.managers.workflow_manager.workflow_manager")
    async def test_resume_execution_coordinator_unavailable(
        self, mock_wf_manager: MagicMock, mock_settings: MagicMock
    ) -> None:
        """Test resume raises 503 when runtime coordinator is unavailable."""
        manager = _make_manager()
        mock_settings.SERVICE_NAME = "service-ai-executor"

        mock_execution = await _make_execution()
        manager.get_execution = AsyncMock(return_value=mock_execution)
        mock_wf_manager.initialize = AsyncMock()
        mock_wf_manager.runtime_coordinator = None

        with pytest.raises(HTTPException) as exc_info:
            await manager.resume_execution(execution_id="exec-123")
        assert exc_info.value.status_code == 503

    @pytest.mark.asyncio
    @patch("app.managers.execution_manager.settings")
    @patch("app.managers.workflow_manager.workflow_manager")
    async def test_resume_execution_claim_queued_rejected(
        self, mock_wf_manager: MagicMock, mock_settings: MagicMock
    ) -> None:
        """Test resume raises 409 when claim_queued is rejected (org already active)."""
        manager = _make_manager()
        mock_settings.SERVICE_NAME = "service-ai-executor"

        mock_execution = await _make_execution()
        manager.get_execution = AsyncMock(return_value=mock_execution)
        mock_wf_manager.initialize = AsyncMock()
        mock_wf_manager.runtime_coordinator = MagicMock()
        mock_wf_manager.runtime_coordinator.claim_queued = AsyncMock(
            return_value=_make_dispatch(accepted=False, reason="already_active")
        )

        with pytest.raises(HTTPException) as exc_info:
            await manager.resume_execution(execution_id="exec-123")
        assert exc_info.value.status_code == 409
        assert "already active" in exc_info.value.detail.lower()

    @pytest.mark.asyncio
    @patch("app.managers.execution_manager.settings")
    @patch("app.managers.workflow_manager.workflow_manager")
    async def test_resume_execution_dispatch_rejected(
        self, mock_wf_manager: MagicMock, mock_settings: MagicMock
    ) -> None:
        """Test resume raises 409 when mark_dispatched is rejected."""
        manager = _make_manager()
        mock_settings.SERVICE_NAME = "service-ai-executor"

        mock_execution = await _make_execution()
        manager.get_execution = AsyncMock(return_value=mock_execution)
        mock_wf_manager.initialize = AsyncMock()
        mock_wf_manager.runtime_coordinator = MagicMock()
        mock_wf_manager.runtime_coordinator.claim_queued = AsyncMock(
            return_value=_make_dispatch()
        )
        mock_wf_manager.runtime_coordinator.mark_dispatched = AsyncMock(
            return_value=_make_dispatch(accepted=False, reason="rate limited")
        )
        mock_wf_manager.runtime_coordinator.release = AsyncMock()

        with pytest.raises(HTTPException) as exc_info:
            await manager.resume_execution(execution_id="exec-123")
        assert exc_info.value.status_code == 409
        assert "cannot be resumed" in exc_info.value.detail.lower()
        mock_wf_manager.runtime_coordinator.release.assert_called_once()

    @pytest.mark.asyncio
    @patch("app.managers.execution_manager.settings")
    @patch("app.managers.workflow_manager.workflow_manager")
    async def test_resume_execution_workflow_error(
        self, mock_wf_manager: MagicMock, mock_settings: MagicMock
    ) -> None:
        """Test resume raises HTTPException when workflow service returns error."""
        manager = _make_manager()
        mock_settings.SERVICE_NAME = "service-ai-executor"

        mock_execution = await _make_execution()
        manager.get_execution = AsyncMock(return_value=mock_execution)
        mock_wf_manager.initialize = AsyncMock()
        mock_wf_manager.runtime_coordinator = MagicMock()
        mock_wf_manager.runtime_coordinator.claim_queued = AsyncMock(
            return_value=_make_dispatch()
        )
        mock_wf_manager.runtime_coordinator.mark_dispatched = AsyncMock(
            return_value=_make_dispatch()
        )
        mock_wf_manager.runtime_coordinator.release = AsyncMock()
        mock_wf_manager.api_client.post = AsyncMock(
            return_value=_make_response(404, {"detail": "Execution not found"})
        )

        with pytest.raises(HTTPException) as exc_info:
            await manager.resume_execution(execution_id="exec-123")
        assert exc_info.value.status_code == 404
        mock_wf_manager.runtime_coordinator.release.assert_called_once()

    @pytest.mark.asyncio
    @patch("app.managers.execution_manager.settings")
    @patch("app.managers.workflow_manager.workflow_manager")
    async def test_resume_execution_workflow_unexpected_error(
        self, mock_wf_manager: MagicMock, mock_settings: MagicMock
    ) -> None:
        """Test resume raises HTTPException on workflow service non-JSON error."""
        manager = _make_manager()
        mock_settings.SERVICE_NAME = "service-ai-executor"

        mock_execution = await _make_execution()
        manager.get_execution = AsyncMock(return_value=mock_execution)
        mock_wf_manager.initialize = AsyncMock()
        mock_wf_manager.runtime_coordinator = MagicMock()
        mock_wf_manager.runtime_coordinator.claim_queued = AsyncMock(
            return_value=_make_dispatch()
        )
        mock_wf_manager.runtime_coordinator.mark_dispatched = AsyncMock(
            return_value=_make_dispatch()
        )
        mock_wf_manager.runtime_coordinator.release = AsyncMock()
        mock_response = _make_response(500)
        mock_response.json.side_effect = ValueError("Invalid JSON")
        mock_wf_manager.api_client.post = AsyncMock(return_value=mock_response)

        with pytest.raises(HTTPException) as exc_info:
            await manager.resume_execution(execution_id="exec-123")
        assert exc_info.value.status_code == 500


class TestRestartExecution:
    """Tests for ExecutionManager.restart_execution (executor side)."""

    @pytest.mark.asyncio
    @patch("app.managers.execution_manager.settings")
    @patch("app.managers.workflow_manager.workflow_manager")
    async def test_restart_execution_success(
        self, mock_wf_manager: MagicMock, mock_settings: MagicMock
    ) -> None:
        """Test successful restart via workflow service."""
        manager = _make_manager()
        mock_settings.SERVICE_NAME = "service-ai-executor"

        mock_execution = await _make_execution()
        manager.get_execution = AsyncMock(return_value=mock_execution)

        mock_wf_manager.initialize = AsyncMock()
        mock_wf_manager.runtime_coordinator = MagicMock()
        mock_wf_manager.runtime_coordinator.claim_queued = AsyncMock(
            return_value=_make_dispatch()
        )
        mock_wf_manager.runtime_coordinator.mark_dispatched = AsyncMock(
            return_value=_make_dispatch()
        )
        mock_wf_manager.api_client.post = AsyncMock(
            return_value=_make_response(
                200,
                {
                    "success": True,
                    "message": "Execution restarted successfully",
                    "execution_id": "exec-123",
                    "new_execution_id": "exec-789",
                },
            )
        )

        result = await manager.restart_execution(execution_id="exec-123")

        assert isinstance(result, RestartResponse)
        assert result.success is True
        mock_wf_manager.runtime_coordinator.claim_queued.assert_called_once()
        mock_wf_manager.runtime_coordinator.mark_dispatched.assert_called_once()
        mock_wf_manager.api_client.post.assert_called_once()

    @pytest.mark.asyncio
    @patch("app.managers.execution_manager.settings")
    @patch("app.managers.workflow_manager.workflow_manager")
    async def test_restart_execution_execution_not_found(
        self, mock_wf_manager: MagicMock, mock_settings: MagicMock
    ) -> None:
        """Test restart raises 404 when execution not found."""
        manager = _make_manager()
        mock_settings.SERVICE_NAME = "service-ai-executor"
        manager.get_execution = AsyncMock(
            side_effect=HTTPException(status_code=404, detail="Execution not found")
        )

        with pytest.raises(HTTPException) as exc_info:
            await manager.restart_execution(execution_id="exec-999")
        assert exc_info.value.status_code == 404

    @pytest.mark.asyncio
    @patch("app.managers.execution_manager.settings")
    @patch("app.managers.workflow_manager.workflow_manager")
    async def test_restart_execution_coordinator_unavailable(
        self, mock_wf_manager: MagicMock, mock_settings: MagicMock
    ) -> None:
        """Test restart raises 503 when runtime coordinator is unavailable."""
        manager = _make_manager()
        mock_settings.SERVICE_NAME = "service-ai-executor"

        mock_execution = await _make_execution()
        manager.get_execution = AsyncMock(return_value=mock_execution)
        mock_wf_manager.initialize = AsyncMock()
        mock_wf_manager.runtime_coordinator = None

        with pytest.raises(HTTPException) as exc_info:
            await manager.restart_execution(execution_id="exec-123")
        assert exc_info.value.status_code == 503

    @pytest.mark.asyncio
    @patch("app.managers.execution_manager.settings")
    @patch("app.managers.workflow_manager.workflow_manager")
    async def test_restart_execution_claim_queued_rejected(
        self, mock_wf_manager: MagicMock, mock_settings: MagicMock
    ) -> None:
        """Test restart raises 409 when claim_queued is rejected (already active)."""
        manager = _make_manager()
        mock_settings.SERVICE_NAME = "service-ai-executor"

        mock_execution = await _make_execution()
        manager.get_execution = AsyncMock(return_value=mock_execution)
        mock_wf_manager.initialize = AsyncMock()
        mock_wf_manager.runtime_coordinator = MagicMock()
        mock_wf_manager.runtime_coordinator.claim_queued = AsyncMock(
            return_value=_make_dispatch(accepted=False, reason="already_active")
        )

        with pytest.raises(HTTPException) as exc_info:
            await manager.restart_execution(execution_id="exec-123")
        assert exc_info.value.status_code == 409
        assert "already active" in exc_info.value.detail.lower()

    @pytest.mark.asyncio
    @patch("app.managers.execution_manager.settings")
    @patch("app.managers.workflow_manager.workflow_manager")
    async def test_restart_execution_dispatch_rejected(
        self, mock_wf_manager: MagicMock, mock_settings: MagicMock
    ) -> None:
        """Test restart raises 409 when mark_dispatched is rejected."""
        manager = _make_manager()
        mock_settings.SERVICE_NAME = "service-ai-executor"

        mock_execution = await _make_execution()
        manager.get_execution = AsyncMock(return_value=mock_execution)
        mock_wf_manager.initialize = AsyncMock()
        mock_wf_manager.runtime_coordinator = MagicMock()
        mock_wf_manager.runtime_coordinator.claim_queued = AsyncMock(
            return_value=_make_dispatch()
        )
        mock_wf_manager.runtime_coordinator.mark_dispatched = AsyncMock(
            return_value=_make_dispatch(accepted=False, reason="rate limited")
        )
        mock_wf_manager.runtime_coordinator.release = AsyncMock()

        with pytest.raises(HTTPException) as exc_info:
            await manager.restart_execution(execution_id="exec-123")
        assert exc_info.value.status_code == 409
        assert "cannot be restarted" in exc_info.value.detail.lower()
        mock_wf_manager.runtime_coordinator.release.assert_called_once()

    @pytest.mark.asyncio
    @patch("app.managers.execution_manager.settings")
    @patch("app.managers.workflow_manager.workflow_manager")
    async def test_restart_execution_workflow_error(
        self, mock_wf_manager: MagicMock, mock_settings: MagicMock
    ) -> None:
        """Test restart raises HTTPException when workflow service returns error."""
        manager = _make_manager()
        mock_settings.SERVICE_NAME = "service-ai-executor"

        mock_execution = await _make_execution()
        manager.get_execution = AsyncMock(return_value=mock_execution)
        mock_wf_manager.initialize = AsyncMock()
        mock_wf_manager.runtime_coordinator = MagicMock()
        mock_wf_manager.runtime_coordinator.claim_queued = AsyncMock(
            return_value=_make_dispatch()
        )
        mock_wf_manager.runtime_coordinator.mark_dispatched = AsyncMock(
            return_value=_make_dispatch()
        )
        mock_wf_manager.runtime_coordinator.release = AsyncMock()
        mock_wf_manager.api_client.post = AsyncMock(
            return_value=_make_response(404, {"detail": "Execution not found"})
        )

        with pytest.raises(HTTPException) as exc_info:
            await manager.restart_execution(execution_id="exec-123")
        assert exc_info.value.status_code == 404
        mock_wf_manager.runtime_coordinator.release.assert_called_once()

    @pytest.mark.asyncio
    @patch("app.managers.execution_manager.settings")
    @patch("app.managers.workflow_manager.workflow_manager")
    async def test_restart_execution_workflow_unexpected_error(
        self, mock_wf_manager: MagicMock, mock_settings: MagicMock
    ) -> None:
        """Test restart raises HTTPException on workflow service non-JSON error."""
        manager = _make_manager()
        mock_settings.SERVICE_NAME = "service-ai-executor"

        mock_execution = await _make_execution()
        manager.get_execution = AsyncMock(return_value=mock_execution)
        mock_wf_manager.initialize = AsyncMock()
        mock_wf_manager.runtime_coordinator = MagicMock()
        mock_wf_manager.runtime_coordinator.claim_queued = AsyncMock(
            return_value=_make_dispatch()
        )
        mock_wf_manager.runtime_coordinator.mark_dispatched = AsyncMock(
            return_value=_make_dispatch()
        )
        mock_wf_manager.runtime_coordinator.release = AsyncMock()
        mock_response = _make_response(500)
        mock_response.json.side_effect = ValueError("Invalid JSON")
        mock_wf_manager.api_client.post = AsyncMock(return_value=mock_response)

        with pytest.raises(HTTPException) as exc_info:
            await manager.restart_execution(execution_id="exec-123")
        assert exc_info.value.status_code == 500
