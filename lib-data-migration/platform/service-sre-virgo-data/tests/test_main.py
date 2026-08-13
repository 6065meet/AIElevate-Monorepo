"""Tests for main application."""



def test_app_import():
    """Test that the app can be imported without errors."""
    from app.main import app

    assert app is not None
    assert "Virgo Data" in app.title


def test_app_has_routes():
    """Test that the app has routes registered."""
    from app.main import app

    routes = [route.path for route in app.routes]
    assert "/health" in routes
    assert "/metrics" in routes


def test_app_has_middleware():
    """Test that CORS middleware is configured."""
    from app.main import app

    # Check middleware is present
    assert len(app.user_middleware) > 0


def test_prometheus_metrics_exist():
    """Test that Prometheus metrics are defined."""
    from app.main import http_request_duration_seconds, http_requests_total

    assert http_requests_total is not None
    assert http_request_duration_seconds is not None


def test_logger_configured():
    """Test that logger is configured."""
    from app.main import logger

    assert logger is not None


def test_settings_loaded():
    """Test that settings are loaded in main."""
    from app.main import settings

    assert settings is not None
    assert settings.service_name == "service-sre-virgo-data"
