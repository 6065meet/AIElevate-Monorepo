"""Tests for the Deploy2Dev client (pure helpers + I/O-bound code with mocks)."""

from unittest.mock import AsyncMock, patch

import httpx
import pytest

from app.clients.deploy2dev_client import (
    Deploy2DevClient,
    _extract_pr_trigger_paths,
    _normalize_trigger_path,
    compute_impacted_services,
)

# ----------------------------------------------------------------------
# Pure helpers
# ----------------------------------------------------------------------


def test_normalize_trigger_path_strips_leading_slashes():
    assert _normalize_trigger_path("/service-ai-claim") == "service-ai-claim"
    assert _normalize_trigger_path("//service/foo") == "service/foo"
    assert _normalize_trigger_path("plain") == "plain"
    assert _normalize_trigger_path("") is None
    assert _normalize_trigger_path(None) is None
    assert _normalize_trigger_path(42) is None


def test_extract_pr_trigger_paths_happy_path():
    ci = {
        "pr": {
            "paths": {
                "include": [
                    "service-ai-claim",
                    "/library-python-common",
                ]
            }
        }
    }
    assert _extract_pr_trigger_paths(ci) == [
        "service-ai-claim",
        "library-python-common",
    ]


def test_extract_pr_trigger_paths_missing_sections_returns_empty():
    assert _extract_pr_trigger_paths({}) == []
    assert _extract_pr_trigger_paths({"pr": "skip"}) == []
    assert _extract_pr_trigger_paths({"pr": {}}) == []
    assert _extract_pr_trigger_paths({"pr": {"paths": {}}}) == []
    assert _extract_pr_trigger_paths({"pr": {"paths": {"include": "no"}}}) == []


def test_compute_impacted_services_basic_match():
    files = [
        "service-ai-claim/app/main.py",
        "service-ux-client-webapp/src/index.ts",
    ]
    trigger_map = {
        "service-ai-claim": ["service-ai-claim"],
        "service-ux-client-webapp": ["service-ux-client-webapp"],
        "service-ai-data": ["service-ai-data"],
    }
    assert compute_impacted_services(files, trigger_map) == [
        "service-ai-claim",
        "service-ux-client-webapp",
    ]


def test_compute_impacted_services_avoids_prefix_collisions():
    files = ["library-python-common-foo/x.py"]
    trigger_map = {
        "library-python-common": ["library-python-common"],
        "library-python-common-foo": ["library-python-common-foo"],
    }
    assert compute_impacted_services(files, trigger_map) == [
        "library-python-common-foo"
    ]


def test_compute_impacted_services_handles_empty_inputs():
    assert compute_impacted_services([], {"a": ["a"]}) == []
    assert compute_impacted_services(["a/b.py"], {}) == []


def test_compute_impacted_services_exact_path_match():
    files = ["Makefile"]
    trigger_map = {"makefile-watcher": ["Makefile"]}
    assert compute_impacted_services(files, trigger_map) == ["makefile-watcher"]


# ----------------------------------------------------------------------
# Logic App
# ----------------------------------------------------------------------


@pytest.mark.asyncio
async def test_trigger_logic_app_returns_status_and_body():
    """trigger_logic_app must return (status, body, None) on success."""
    client = Deploy2DevClient(
        logic_app_url="https://example.invalid/trigger",
        github_token="t",
        azdo_pat="p",
    )

    fake_resp = httpx.Response(202, text="accepted")

    async def fake_post(self, url, json):  # noqa: ARG001
        return fake_resp

    with patch.object(httpx.AsyncClient, "post", new=fake_post):
        status_code, body, error = await client.trigger_logic_app(
            {"service": "x", "prNumber": "main"}
        )

    assert status_code == 202
    assert body == "accepted"
    assert error is None


@pytest.mark.asyncio
async def test_trigger_logic_app_handles_timeout():
    client = Deploy2DevClient(logic_app_url="https://example.invalid/trigger")

    async def fake_post(self, url, json):  # noqa: ARG001
        raise httpx.TimeoutException("boom")

    with patch.object(httpx.AsyncClient, "post", new=fake_post):
        status_code, body, error = await client.trigger_logic_app({})

    assert status_code == 0
    assert body == ""
    assert error is not None
    assert "timed out" in error


@pytest.mark.asyncio
async def test_trigger_logic_app_no_url_configured_returns_error():
    client = Deploy2DevClient(logic_app_url="")
    status_code, body, error = await client.trigger_logic_app({})
    assert status_code == 0
    assert body == ""
    assert error == "Logic App URL not configured"


# ----------------------------------------------------------------------
# AzDO build fallback
# ----------------------------------------------------------------------


@pytest.mark.asyncio
async def test_fetch_build_info_returns_defaults_when_no_pipeline():
    client = Deploy2DevClient(azdo_pat="pat")
    with patch.object(
        Deploy2DevClient,
        "get_azdo_pipeline_id",
        new_callable=AsyncMock,
        return_value=None,
    ):
        result = await client.fetch_build_info("svc", "main")
    assert result == {
        "build_id": "1",
        "commit_sha": "1",
        "branch_name": "main",
        "pipeline_run_url": "",
        "used_fallback": True,
        "resolution": "no_pipeline",
    }


@pytest.mark.asyncio
async def test_fetch_build_info_falls_back_to_main():
    client = Deploy2DevClient(azdo_pat="pat")

    main_build = {
        "build_id": "42",
        "commit_sha": "abc",
        "branch_name": "main",
        "pipeline_run_url": "https://dev.azure.com/x/_build?buildId=42",
    }

    with (
        patch.object(
            Deploy2DevClient,
            "get_azdo_pipeline_id",
            new_callable=AsyncMock,
            return_value=99,
        ),
        patch.object(
            Deploy2DevClient,
            "get_pr_branch",
            new_callable=AsyncMock,
            return_value="feat-x",
        ),
        patch.object(
            Deploy2DevClient,
            "get_latest_successful_build",
            new_callable=AsyncMock,
            side_effect=[None, main_build],
        ),
    ):
        result = await client.fetch_build_info("svc", "123")

    assert result["build_id"] == "42"
    assert result["branch_name"] == "main"
    assert result["used_fallback"] is True
    assert result["resolution"] == "main_fallback"


@pytest.mark.asyncio
async def test_fetch_build_info_uses_pr_build_when_available():
    client = Deploy2DevClient(azdo_pat="pat")
    pr_build = {
        "build_id": "11",
        "commit_sha": "deadbeef",
        "branch_name": "feat-x",
        "pipeline_run_url": "",
    }
    with (
        patch.object(
            Deploy2DevClient,
            "get_azdo_pipeline_id",
            new_callable=AsyncMock,
            return_value=99,
        ),
        patch.object(
            Deploy2DevClient,
            "get_pr_branch",
            new_callable=AsyncMock,
            return_value="feat-x",
        ),
        patch.object(
            Deploy2DevClient,
            "get_latest_successful_build",
            new_callable=AsyncMock,
            return_value=pr_build,
        ),
    ):
        result = await client.fetch_build_info("svc", "123")

    assert result["build_id"] == "11"
    assert result["branch_name"] == "feat-x"
    assert result["used_fallback"] is False
    assert result["resolution"] == "pr_build"
