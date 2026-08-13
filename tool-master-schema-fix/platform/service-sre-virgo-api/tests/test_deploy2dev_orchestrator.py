"""Tests for the Deploy2Dev orchestrator (submission + run + rollback)."""

import uuid
from unittest.mock import AsyncMock

import pytest

from app.services.deploy2dev_orchestrator import (
    ActiveDeploymentError,
    Deploy2DevOrchestrator,
    ImpactMismatchError,
    PrClosedError,
)


@pytest.fixture
def fake_data_client():
    """Mock VirgoDataClient with the methods the orchestrator uses."""
    c = AsyncMock()
    c.list_entities = AsyncMock()
    c.create_entity = AsyncMock()
    c.get_entity = AsyncMock()
    c.patch_entity = AsyncMock()
    return c


@pytest.fixture
def fake_deploy_client():
    """Mock Deploy2DevClient with all orchestrator-touched methods."""
    c = AsyncMock()
    c.is_pr_open = AsyncMock(return_value=True)
    c.get_pr_branch = AsyncMock(return_value="feat-x")
    c.get_pr_files = AsyncMock(return_value=["service-ai-claim/app/main.py"])
    c.discover_services_with_triggers = AsyncMock(
        return_value={"service-ai-claim": ["service-ai-claim"]}
    )
    c.fetch_build_info = AsyncMock(
        return_value={
            "build_id": "10",
            "commit_sha": "abc",
            "branch_name": "feat-x",
            "pipeline_run_url": "",
            "used_fallback": False,
        }
    )
    c.trigger_logic_app = AsyncMock(return_value=(202, "ok", None))
    c.get_main_head_sha = AsyncMock(return_value="mainsha")
    return c


# ----------------------------------------------------------------------
# submit_group
# ----------------------------------------------------------------------


@pytest.mark.asyncio
async def test_submit_group_rejects_when_active_group_exists(
    fake_data_client, fake_deploy_client
):
    fake_data_client.list_entities.return_value = {
        "items": [{"id": "g1"}],
        "total": 1,
    }

    orch = Deploy2DevOrchestrator(fake_data_client, fake_deploy_client)
    with pytest.raises(ActiveDeploymentError):
        await orch.submit_group(
            tenant_id=uuid.uuid4(),
            requester_user_id=uuid.uuid4(),
            requester_email="me@x.com",
            pr_number="123",
            services=["service-ai-claim"],
        )


@pytest.mark.asyncio
async def test_submit_group_rejects_when_pr_closed(
    fake_data_client, fake_deploy_client
):
    fake_data_client.list_entities.return_value = {"items": [], "total": 0}
    fake_deploy_client.is_pr_open.return_value = False

    orch = Deploy2DevOrchestrator(fake_data_client, fake_deploy_client)
    with pytest.raises(PrClosedError):
        await orch.submit_group(
            tenant_id=uuid.uuid4(),
            requester_user_id=uuid.uuid4(),
            requester_email="me@x.com",
            pr_number="123",
            services=["service-ai-claim"],
        )


@pytest.mark.asyncio
async def test_submit_group_rejects_unimpacted_service(
    fake_data_client, fake_deploy_client
):
    fake_data_client.list_entities.return_value = {"items": [], "total": 0}
    fake_deploy_client.get_pr_files.return_value = ["service-ai-claim/main.py"]
    fake_deploy_client.discover_services_with_triggers.return_value = {
        "service-ai-claim": ["service-ai-claim"],
        "service-ai-data": ["service-ai-data"],
    }

    orch = Deploy2DevOrchestrator(fake_data_client, fake_deploy_client)
    with pytest.raises(ImpactMismatchError):
        await orch.submit_group(
            tenant_id=uuid.uuid4(),
            requester_user_id=uuid.uuid4(),
            requester_email="me@x.com",
            pr_number="123",
            services=["service-ai-claim", "service-ai-data"],
        )


@pytest.mark.asyncio
async def test_submit_group_rejects_empty_services(
    fake_data_client, fake_deploy_client
):
    fake_data_client.list_entities.return_value = {"items": [], "total": 0}

    orch = Deploy2DevOrchestrator(fake_data_client, fake_deploy_client)
    with pytest.raises(ValueError):
        await orch.submit_group(
            tenant_id=uuid.uuid4(),
            requester_user_id=uuid.uuid4(),
            requester_email="me@x.com",
            pr_number="123",
            services=[],
        )


@pytest.mark.asyncio
async def test_submit_group_persists_group_and_child_rows(
    fake_data_client, fake_deploy_client
):
    fake_data_client.list_entities.return_value = {"items": [], "total": 0}
    new_group_id = str(uuid.uuid4())
    fake_data_client.create_entity.side_effect = [
        {"id": new_group_id, "services": ["service-ai-claim"]},
        {"id": str(uuid.uuid4())},
    ]

    orch = Deploy2DevOrchestrator(fake_data_client, fake_deploy_client)
    group = await orch.submit_group(
        tenant_id=uuid.uuid4(),
        requester_user_id=uuid.uuid4(),
        requester_email="me@x.com",
        pr_number="123",
        services=["service-ai-claim"],
    )

    assert group["id"] == new_group_id
    # First call: group; second call: child deployment
    assert fake_data_client.create_entity.call_count == 2
    first_call = fake_data_client.create_entity.call_args_list[0]
    assert first_call.args[0] == "deploy2dev_deployment_group"
    assert first_call.args[1]["status"] == "IN_PROGRESS"
    second_call = fake_data_client.create_entity.call_args_list[1]
    assert second_call.args[0] == "deploy2dev_deployment"
    assert second_call.args[1]["kind"] == "INITIAL"
    assert second_call.args[1]["status"] == "PENDING"


@pytest.mark.asyncio
async def test_submit_group_main_branch_skips_impact_check(
    fake_data_client, fake_deploy_client
):
    fake_data_client.list_entities.return_value = {"items": [], "total": 0}
    fake_data_client.create_entity.return_value = {"id": "g1"}

    orch = Deploy2DevOrchestrator(fake_data_client, fake_deploy_client)
    await orch.submit_group(
        tenant_id=uuid.uuid4(),
        requester_user_id=uuid.uuid4(),
        requester_email="me@x.com",
        pr_number="main",
        services=["service-ai-claim", "service-ai-data"],
    )

    fake_deploy_client.get_pr_files.assert_not_called()
    fake_deploy_client.discover_services_with_triggers.assert_not_called()


# ----------------------------------------------------------------------
# run_group
# ----------------------------------------------------------------------


def _group(group_id: str, services: list[str], pr_number: str = "123") -> dict:
    return {
        "id": group_id,
        "services": services,
        "pr_number": pr_number,
        "requester_email": "me@x.com",
        "tenant_id": str(uuid.uuid4()),
    }


def _children(group_id: str, services: list[str]) -> dict:
    return {
        "items": [
            {
                "id": str(uuid.uuid4()),
                "group_id": group_id,
                "service": s,
                "status": "PENDING",
                "kind": "INITIAL",
                "tenant_id": str(uuid.uuid4()),
            }
            for s in services
        ]
    }


@pytest.mark.asyncio
async def test_run_group_all_services_triggered(fake_data_client, fake_deploy_client):
    group_id = str(uuid.uuid4())
    services = ["service-ai-claim", "service-ai-data"]
    fake_data_client.get_entity.return_value = _group(group_id, services)
    fake_data_client.list_entities.return_value = _children(group_id, services)

    orch = Deploy2DevOrchestrator(fake_data_client, fake_deploy_client)
    await orch.run_group(group_id)

    # Group patched to TRIGGERED at the end
    last_group_patch = [
        call
        for call in fake_data_client.patch_entity.call_args_list
        if call.args[0] == "deploy2dev_deployment_group"
    ][-1]
    assert last_group_patch.args[2]["status"] == "TRIGGERED"

    # Logic App called once per service
    assert fake_deploy_client.trigger_logic_app.call_count == 2


@pytest.mark.asyncio
async def test_run_group_failure_triggers_rollback(
    fake_data_client, fake_deploy_client
):
    group_id = str(uuid.uuid4())
    services = ["service-ai-claim", "service-ai-data"]
    fake_data_client.get_entity.return_value = _group(group_id, services)

    # First call: load INITIAL children for run_group
    children_response = _children(group_id, services)
    # Second call (in _lookup_rollback_target): no prior good deployment
    no_prior = {"items": []}
    fake_data_client.list_entities.side_effect = [children_response, no_prior]

    # First service succeeds, second fails
    fake_deploy_client.trigger_logic_app.side_effect = [
        (202, "ok", None),  # service-ai-claim INITIAL succeeds
        (500, "boom", None),  # service-ai-data INITIAL fails
        (202, "ok", None),  # service-ai-claim ROLLBACK succeeds
    ]

    orch = Deploy2DevOrchestrator(fake_data_client, fake_deploy_client)
    await orch.run_group(group_id)

    # Three Logic App calls: 2 INITIAL + 1 ROLLBACK
    assert fake_deploy_client.trigger_logic_app.call_count == 3

    # A ROLLBACK row should have been created
    rollback_creates = [
        call
        for call in fake_data_client.create_entity.call_args_list
        if call.args[0] == "deploy2dev_deployment"
        and call.args[1].get("kind") == "ROLLBACK"
    ]
    assert len(rollback_creates) == 1
    assert rollback_creates[0].args[1]["service"] == "service-ai-claim"

    # Final group status is PARTIAL_FAILURE_ROLLED_BACK
    last_group_patch = [
        call
        for call in fake_data_client.patch_entity.call_args_list
        if call.args[0] == "deploy2dev_deployment_group"
    ][-1]
    assert last_group_patch.args[2]["status"] == "PARTIAL_FAILURE_ROLLED_BACK"


@pytest.mark.asyncio
async def test_run_group_rollback_failure_marks_rollback_failed(
    fake_data_client, fake_deploy_client
):
    group_id = str(uuid.uuid4())
    services = ["service-ai-claim", "service-ai-data"]
    fake_data_client.get_entity.return_value = _group(group_id, services)
    fake_data_client.list_entities.side_effect = [
        _children(group_id, services),
        {"items": []},  # no prior deployment for rollback target lookup
    ]

    # INITIAL #1 succeeds, INITIAL #2 fails, rollback also fails
    fake_deploy_client.trigger_logic_app.side_effect = [
        (202, "ok", None),
        (500, "boom", None),
        (500, "rollback boom", None),
    ]

    orch = Deploy2DevOrchestrator(fake_data_client, fake_deploy_client)
    await orch.run_group(group_id)

    last_group_patch = [
        call
        for call in fake_data_client.patch_entity.call_args_list
        if call.args[0] == "deploy2dev_deployment_group"
    ][-1]
    assert last_group_patch.args[2]["status"] == "ROLLBACK_FAILED"


@pytest.mark.asyncio
async def test_run_group_first_service_fails_no_rollback_needed(
    fake_data_client, fake_deploy_client
):
    """First-service failure with nothing to roll back -> FAILED (complete failure).

    A "partial failure" only makes sense if at least one service was previously
    triggered successfully; otherwise the group is a complete failure.
    """
    group_id = str(uuid.uuid4())
    services = ["service-ai-claim"]
    fake_data_client.get_entity.return_value = _group(group_id, services)
    fake_data_client.list_entities.return_value = _children(group_id, services)
    fake_deploy_client.trigger_logic_app.return_value = (500, "boom", None)

    orch = Deploy2DevOrchestrator(fake_data_client, fake_deploy_client)
    await orch.run_group(group_id)

    # Only one Logic App call (the failing INITIAL)
    assert fake_deploy_client.trigger_logic_app.call_count == 1

    last_group_patch = [
        call
        for call in fake_data_client.patch_entity.call_args_list
        if call.args[0] == "deploy2dev_deployment_group"
    ][-1]
    assert last_group_patch.args[2]["status"] == "FAILED"
