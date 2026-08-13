"""Tests for FastAPI dependency helpers in app.api.dependencies."""

import pytest
from fastapi import HTTPException

from app.api import dependencies


@pytest.mark.asyncio
async def test_get_elastic_service_raises_503_when_not_ready(monkeypatch):
    """get_elastic_service raises 503 if ecm not ready."""
    monkeypatch.setattr(dependencies.ecm, "is_ready", lambda: False)
    with pytest.raises(HTTPException) as ei:
        await dependencies.get_elastic_service()
    assert ei.value.status_code == 503
    assert "not configured" in ei.value.detail


@pytest.mark.asyncio
async def test_get_elastic_service_returns_service_when_ready(monkeypatch):
    """get_elastic_service returns ElasticService constructed with ecm.client."""
    # Make the manager "ready" and provide a backing client
    monkeypatch.setattr(dependencies.ecm, "is_ready", lambda: True)
    monkeypatch.setattr(dependencies.ecm, "_client", "CLIENT")  # <- set backing field

    # Capture constructor argument
    constructed = {}

    class DummyElasticService:
        def __init__(self, client):
            constructed["client"] = client
            self.client = client

    monkeypatch.setattr(dependencies, "ElasticService", DummyElasticService)
    svc = await dependencies.get_elastic_service()
    assert isinstance(svc, DummyElasticService)
    assert constructed["client"] == "CLIENT"
    assert svc.client == "CLIENT"


def test_get_data_manager_wraps_provided_elastic_service(monkeypatch):
    """get_data_manager returns DataManager constructed with provided ElasticService."""
    captured = {}

    class DummyDM:
        def __init__(self, es):
            captured["es"] = es

    monkeypatch.setattr(dependencies, "DataManager", DummyDM)
    es_sentinel = object()
    dm = dependencies.get_data_manager(es=es_sentinel)
    assert isinstance(dm, DummyDM)
    assert captured["es"] is es_sentinel
