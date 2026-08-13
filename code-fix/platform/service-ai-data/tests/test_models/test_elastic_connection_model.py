"""Tests for ElasticConfig model."""

import pytest

from app.models.elastic_connection import ElasticConfig


def test_defaults_produce_expected_kwargs():
    """Defaults yield hosts (empty), verify_certs and request_timeout."""
    cfg = ElasticConfig()
    out = cfg.client_kwargs()
    assert out["hosts"] == []
    assert out["verify_certs"] is True
    assert isinstance(out["request_timeout"], (int, float))


def test_single_host_normalizes_and_client_kwargs():
    """Supplying host normalizes to hosts=[host] and emits ES-ready kwargs."""
    cfg = ElasticConfig(host="http://es:9200")
    assert cfg.host == "http://es:9200"
    assert cfg.hosts == ["http://es:9200"]
    out = cfg.client_kwargs()
    assert out["hosts"] == ["http://es:9200"]


@pytest.mark.parametrize(
    "user, pwd, expected_present",
    [
        ("u", "p", True),
        ("u", None, False),
        (None, "p", False),
    ],
)
def test_basic_auth_included_only_when_both_present(user, pwd, expected_present):
    """basic_auth appears only when both user and pass are set."""
    cfg = ElasticConfig(host="http://es:9200", basic_user=user, basic_pass=pwd)
    out = cfg.client_kwargs()
    if expected_present:
        assert out.get("basic_auth") == ("u", "p")
    else:
        assert "basic_auth" not in out


def test_verify_and_timeout_propagate():
    """verify_certs and request_timeout always propagate."""
    cfg = ElasticConfig(host="http://es:9200", verify_certs=False, request_timeout=7.5)
    out = cfg.client_kwargs()
    assert out["hosts"] == ["http://es:9200"]
    assert out["verify_certs"] is False
    assert out["request_timeout"] == 7.5
