"""Tests for execution recorder backend selection."""

from __future__ import annotations

from unittest.mock import AsyncMock, MagicMock

import pytest
from library_ai_executions import ExecutionContext, ExecutionRecorder

from app.runtime import execution_recording


@pytest.mark.asyncio
async def test_create_execution_recorder_uses_relational_client(monkeypatch):
    """Relational mode passes the relational client into ExecutionRecorder."""
    monkeypatch.setattr(
        execution_recording,
        "use_relational_db",
        AsyncMock(return_value=True),
    )
    relational_client = MagicMock()
    data_client = MagicMock()
    context = ExecutionContext(organization_id="org-1", pipeline_name="pipe")

    recorder = await execution_recording.create_execution_recorder(
        context,
        data_client=data_client,
        relational_client=relational_client,
    )

    assert isinstance(recorder, ExecutionRecorder)
    assert recorder.storage.client is relational_client


@pytest.mark.asyncio
async def test_create_execution_recorder_uses_runtime_relational_client(monkeypatch):
    """Relational mode resolves the runtime singleton when none is injected."""
    monkeypatch.setattr(
        execution_recording,
        "use_relational_db",
        AsyncMock(return_value=True),
    )
    relational_client = MagicMock()
    monkeypatch.setattr(
        execution_recording,
        "get_relational_data_client_instance",
        lambda: relational_client,
    )
    context = ExecutionContext(organization_id="org-1", pipeline_name="pipe")

    recorder = await execution_recording.create_execution_recorder(context)

    assert recorder.storage.client is relational_client
