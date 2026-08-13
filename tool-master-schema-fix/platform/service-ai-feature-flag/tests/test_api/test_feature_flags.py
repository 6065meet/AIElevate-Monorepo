"""API tests for feature flag facade endpoints."""

from fastapi.testclient import TestClient

from app.core.config import settings
from app.main import app
from app.services.feature_flag_facade import feature_flag_facade

client = TestClient(app)


class _UnavailableFeatureFlags:
    """Provider stub that forces facade fallback behavior."""

    is_initialized = False

    def get_variation_detail(self, flag_key, default, **context):
        return {"value": default, "reason": {"kind": "ERROR"}}


def test_health_endpoint() -> None:
    """Health endpoint should return status payload."""
    response = client.get("/health")

    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "Healthy"
    assert "ld_initialized" in payload


def test_evaluate_endpoint_with_default() -> None:
    """Evaluate endpoint should return fallback/default-shaped payload."""
    response = client.post(
        "/api/v1/feature-flags/evaluate",
        json={
            "flag_key": "non-existent-flag",
            "default": False,
            "context": {"service_name": "service-ai-feature-flag"},
        },
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["flag_key"] == "non-existent-flag"
    assert "value" in payload
    assert payload["source"] in {"launchdarkly", "fallback"}


def test_evaluate_endpoint_uses_caller_default_without_configured_fallback(
    monkeypatch,
) -> None:
    """When LD is unavailable and no fallback is configured, use request default."""
    monkeypatch.setattr(
        feature_flag_facade,
        "_feature_flags",
        _UnavailableFeatureFlags(),
    )
    monkeypatch.setattr(settings, "DEFAULT_FLAG_FALLBACKS", {})

    response = client.post(
        "/api/v1/feature-flags/evaluate",
        json={
            "flag_key": "local-default-flag",
            "default": True,
            "context": {"service_name": "service-ai-workflow"},
        },
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["flag_key"] == "local-default-flag"
    assert payload["value"] is True
    assert payload["source"] == "fallback"


def test_evaluate_endpoint_uses_configured_default_flag_fallback(
    monkeypatch,
) -> None:
    """Configured local fallbacks override the request default for that flag."""
    monkeypatch.setattr(
        feature_flag_facade,
        "_feature_flags",
        _UnavailableFeatureFlags(),
    )
    monkeypatch.setattr(
        settings,
        "DEFAULT_FLAG_FALLBACKS",
        {"release-ai-11224-allow-pipeline-interruption": True},
    )

    response = client.post(
        "/api/v1/feature-flags/evaluate",
        json={
            "flag_key": "release-ai-11224-allow-pipeline-interruption",
            "default": False,
            "context": {"service_name": "service-ai-workflow"},
        },
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["flag_key"] == "release-ai-11224-allow-pipeline-interruption"
    assert payload["value"] is True
    assert payload["source"] == "fallback"


def test_batch_evaluate_endpoint() -> None:
    """Batch evaluate endpoint should return one result per input."""
    response = client.post(
        "/api/v1/feature-flags/evaluate-batch",
        json={
            "evaluations": [
                {
                    "flag_key": "flag-a",
                    "default": True,
                    "context": {"service_name": "service-ai-feature-flag"},
                },
                {
                    "flag_key": "flag-b",
                    "default": "off",
                    "context": {"service_name": "service-ai-feature-flag"},
                },
            ]
        },
    )

    assert response.status_code == 200
    payload = response.json()
    assert len(payload["results"]) == 2
