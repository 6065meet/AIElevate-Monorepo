"""Tests for bootstrap middleware functionality."""

import threading

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.testclient import TestClient


def create_test_app(test_bootstrap_event: threading.Event | None = None):
    """Create a clean test app with only the middleware, no lifespan."""
    app = FastAPI()

    # Use a provided test event or a fresh one per test
    bootstrap_event = test_bootstrap_event or threading.Event()

    @app.middleware("http")
    async def bootstrap_middleware(request: Request, call_next):
        """Middleware to block API calls during bootstrap."""
        # Allow health, metrics, and docs endpoints during bootstrap
        allowed_during_bootstrap = [
            "/health",
            "/metrics",
            "/docs",
            "/openapi.json",
            "/redoc",
        ]

        if not bootstrap_event.is_set() and not any(
            request.url.path.startswith(path) for path in allowed_during_bootstrap
        ):
            return JSONResponse(
                status_code=503,
                content={
                    "detail": (
                        "Service is still bootstrapping. "
                        "Please try again in a moment."
                    ),
                    "status": "bootstrapping",
                },
            )

        response = await call_next(request)
        return response

    @app.get("/health")
    async def health():
        return {"status": "ok"}

    @app.get("/metrics")
    async def metrics():
        return {"metrics": "data"}

    @app.get("/api/v1/indices")
    async def get_indices():
        return {"indices": ["test"]}

    return app


class TestBootstrapMiddleware:
    """Test bootstrap middleware functionality."""

    def test_api_calls_blocked_during_bootstrap(self):
        """API calls should be blocked with 503 during bootstrap."""
        test_bootstrap_complete = threading.Event()
        test_bootstrap_complete.clear()

        test_app = create_test_app(test_bootstrap_complete)

        with TestClient(test_app) as client:
            response = client.get("/api/v1/indices")
            assert response.status_code == 503
            assert "service" in response.json()["detail"].lower()
            assert response.json()["status"] == "bootstrapping"

    def test_api_calls_allowed_after_bootstrap(self):
        """API calls should be allowed after bootstrap completion."""
        test_bootstrap_complete = threading.Event()
        test_bootstrap_complete.set()

        test_app = create_test_app(test_bootstrap_complete)

        with TestClient(test_app) as client:
            response = client.get("/api/v1/indices")
            assert response.status_code != 503

    def test_bootstrap_middleware_allows_specific_endpoints(self):
        """Bootstrap middleware should allow specific endpoints during bootstrap."""
        test_bootstrap_complete = threading.Event()
        test_bootstrap_complete.clear()

        test_app = create_test_app(test_bootstrap_complete)

        with TestClient(test_app) as client:
            # Health endpoint should work
            response = client.get("/health")
            assert response.status_code == 200

            # Metrics endpoint should work
            response = client.get("/metrics")
            assert response.status_code == 200

            # Docs should work
            response = client.get("/docs")
            assert response.status_code == 200

            # API endpoints should be blocked with 503 during bootstrap
            response = client.get("/api/v1/indices")
            assert response.status_code == 503
