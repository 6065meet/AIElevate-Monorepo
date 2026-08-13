"""Integration-style tests for Deploy2Dev endpoints (tenant guard + lists)."""

import uuid
from unittest.mock import AsyncMock, patch

import pytest
from fastapi import status

from app.auth.permissions import get_current_user_teams, require_admin_role
from app.clients.deploy2dev_client import Deploy2DevClient, get_deploy2dev_client
from app.main import app


def _user_teams_override() -> dict:
    return {
        "user_id": str(uuid.uuid4()),
        "email": "user@test.com",
        "name": "Test User",
        "teams": [
            {
                "team_id": "t1",
                "team_name": "Test",
                "is_manager": True,
                "roles": ["Administrator"],
            }
        ],
    }


@pytest.fixture
def deploy_client_mock():
    """Override the Deploy2DevClient FastAPI dependency with a mock."""
    mock = AsyncMock(spec=Deploy2DevClient)
    mock.discover_services_with_triggers = AsyncMock(
        return_value={"service-ai-claim": ["service-ai-claim"]}
    )
    mock.fetch_open_prs = AsyncMock(
        return_value=[{"number": "main", "title": "main", "branch": "main"}]
    )
    mock.get_pr_files = AsyncMock(return_value=["service-ai-claim/x.py"])
    mock.get_pr_branch = AsyncMock(return_value="feat-x")
    mock.fetch_build_info = AsyncMock(
        return_value={
            "build_id": "1",
            "commit_sha": "abc",
            "branch_name": "main",
            "pipeline_run_url": "",
            "used_fallback": False,
        }
    )
    mock.is_pr_open = AsyncMock(return_value=True)
    mock.trigger_logic_app = AsyncMock(return_value=(202, "ok", None))
    mock.get_main_head_sha = AsyncMock(return_value="mainsha")

    app.dependency_overrides[get_deploy2dev_client] = lambda: mock
    yield mock
    app.dependency_overrides.pop(get_deploy2dev_client, None)


@pytest.fixture
def admin_client(client):  # noqa: ARG001 — `client` fixture pre-overrides require_admin_role
    """Provide a TestClient with user-teams + admin overrides applied."""
    app.dependency_overrides[get_current_user_teams] = _user_teams_override
    app.dependency_overrides[require_admin_role] = _user_teams_override
    yield client
    app.dependency_overrides.pop(get_current_user_teams, None)


# ----------------------------------------------------------------------
# Discovery endpoints
# ----------------------------------------------------------------------


def test_list_services(admin_client, deploy_client_mock):
    resp = admin_client.get("/api/v1/deploy2dev/services")
    assert resp.status_code == status.HTTP_200_OK
    body = resp.json()
    assert "service-ai-claim" in body["services"]
    assert body["trigger_map"]["service-ai-claim"] == ["service-ai-claim"]


def test_list_open_prs(admin_client, deploy_client_mock):
    resp = admin_client.get("/api/v1/deploy2dev/prs")
    assert resp.status_code == status.HTTP_200_OK
    assert resp.json()["total"] == 1


def test_pr_impact_for_main_returns_all(admin_client, deploy_client_mock):
    resp = admin_client.get("/api/v1/deploy2dev/pr_impact?pr_number=main")
    assert resp.status_code == status.HTTP_200_OK
    body = resp.json()
    assert body["pr_number"] == "main"
    assert body["services"] == ["service-ai-claim"]


def test_pr_impact_for_pr_uses_diff(admin_client, deploy_client_mock):
    resp = admin_client.get("/api/v1/deploy2dev/pr_impact?pr_number=42")
    assert resp.status_code == status.HTTP_200_OK
    body = resp.json()
    assert body["services"] == ["service-ai-claim"]
    assert body["branch"] == "feat-x"


def test_build_info(admin_client, deploy_client_mock):
    resp = admin_client.get(
        "/api/v1/deploy2dev/build_info?service=service-ai-claim&pr_number=main"
    )
    assert resp.status_code == status.HTTP_200_OK
    assert resp.json()["build_id"] == "1"


# ----------------------------------------------------------------------
# Group CRUD
# ----------------------------------------------------------------------


def test_create_group_blocks_when_platform_id_mismatched(
    admin_client, deploy_client_mock
):
    tenant_id = str(uuid.uuid4())
    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.get_entity",
        new_callable=AsyncMock,
        return_value={"id": tenant_id, "platform_id": "ailevate-prod"},
    ):
        resp = admin_client.post(
            "/api/v1/deploy2dev_deployment_groups",
            json={
                "tenant_id": tenant_id,
                "pr_number": "main",
                "services": ["service-ai-claim"],
            },
        )
    assert resp.status_code == status.HTTP_403_FORBIDDEN


def test_create_group_blocks_when_active_group_exists(admin_client, deploy_client_mock):
    tenant_id = str(uuid.uuid4())
    with (
        patch(
            "app.clients.virgo_data_client.VirgoDataClient.get_entity",
            new_callable=AsyncMock,
            return_value={"id": tenant_id, "platform_id": "ailevate-dev"},
        ),
        patch(
            "app.clients.virgo_data_client.VirgoDataClient.list_entities",
            new_callable=AsyncMock,
            return_value={"items": [{"id": "g1"}], "total": 1},
        ),
    ):
        resp = admin_client.post(
            "/api/v1/deploy2dev_deployment_groups",
            json={
                "tenant_id": tenant_id,
                "pr_number": "main",
                "services": ["service-ai-claim"],
            },
        )
    assert resp.status_code == status.HTTP_409_CONFLICT


def test_list_groups_returns_pagination_envelope(admin_client):
    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.list_entities",
        new_callable=AsyncMock,
        return_value={"items": [{"id": "g1"}], "total": 1},
    ):
        resp = admin_client.get("/api/v1/deploy2dev_deployment_groups")
    assert resp.status_code == status.HTTP_200_OK
    body = resp.json()
    assert body["total"] == 1
    assert body["items"][0]["id"] == "g1"


def test_delete_group_admin_only(admin_client):
    group_id = str(uuid.uuid4())
    with patch(
        "app.clients.virgo_data_client.VirgoDataClient.delete_entity",
        new_callable=AsyncMock,
        return_value=True,
    ):
        resp = admin_client.delete(f"/api/v1/deploy2dev_deployment_groups/{group_id}")
    assert resp.status_code == status.HTTP_204_NO_CONTENT
