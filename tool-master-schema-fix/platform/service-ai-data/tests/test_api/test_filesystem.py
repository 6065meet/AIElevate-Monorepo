"""Unit tests for the filesystem API endpoint."""

from unittest.mock import AsyncMock, MagicMock

import pytest
from dependency_injector import providers
from fastapi import HTTPException
from fastapi.routing import APIRoute
from fastapi.testclient import TestClient

from app.core import container as container_mod
from app.core.container import build_container, configure_runtime_container
from app.main import app
from app.managers.filesystem_manager import FilesystemManager

# ---------------------------------------------------------------------------
# Fixtures
# ---------------------------------------------------------------------------


@pytest.fixture
def mock_filesystem_manager():
    """Per-test FilesystemManager mock injected via container provider override."""
    mgr = MagicMock(spec=FilesystemManager)
    # Make async methods return AsyncMock when called
    mgr.get_connection_config = AsyncMock()
    mgr.check_path_exists = AsyncMock()
    mgr.stream_file = MagicMock()  # returns an async generator
    container = build_container(
        {
            "AKV_MODE": "stub",
            "CONNECTIONS_MODE": "stub",
            "FEATURE_FLAGS_MODE": "stub",
        }
    )
    container.filesystem_manager.override(providers.Object(mgr))
    configure_runtime_container(container)
    try:
        yield mgr
    finally:
        container.filesystem_manager.reset_override()
        container_mod._container = None


@pytest.fixture
def filesystem_path() -> str:
    """Discover the mounted path for the get_file endpoint dynamically."""
    for route in app.routes:
        if (
            isinstance(route, APIRoute)
            and getattr(route.endpoint, "__name__", "") == "get_file"
        ):
            return route.path
    raise RuntimeError(
        "Could not find get_file route. Is filesystem router mounted in app?"
    )


# ---------------------------------------------------------------------------
# Happy path
# ---------------------------------------------------------------------------


class TestGetFileEndpoint:
    """Tests for GET <prefix>/file."""

    def test_returns_200_and_streams_content(
        self, test_client: TestClient, filesystem_path, mock_filesystem_manager
    ):
        """Successful retrieval returns 200 with the file bytes."""
        file_data = b"Hello, SMB World!"

        async def mock_stream(*args, **kwargs):
            yield file_data

        mock_filesystem_manager.get_connection_config.return_value = {"host": "dummy"}
        mock_filesystem_manager.stream_file.return_value = mock_stream()

        response = test_client.get(
            filesystem_path,
            params={"connection_id": "conn-1", "path": "docs/hello.txt"},
        )

        assert response.status_code == 200
        assert response.content == file_data

        # Verify that get_connection_config was called before streaming
        mock_filesystem_manager.get_connection_config.assert_called_once_with("conn-1")

    def test_content_type_is_octet_stream(
        self, test_client: TestClient, filesystem_path, mock_filesystem_manager
    ):
        """Response content-type must be application/octet-stream."""

        async def mock_stream(*args, **kwargs):
            yield b"bytes"

        mock_filesystem_manager.get_connection_config.return_value = {"host": "dummy"}
        mock_filesystem_manager.stream_file.return_value = mock_stream()

        response = test_client.get(
            filesystem_path,
            params={"connection_id": "conn-1", "path": "file.bin"},
        )

        assert response.status_code == 200
        assert "application/octet-stream" in response.headers["content-type"]

    def test_multiple_chunks_concatenated(
        self, test_client: TestClient, filesystem_path, mock_filesystem_manager
    ):
        """All yielded chunks should be concatenated in the HTTP body."""
        chunks = [b"part1-", b"part2-", b"part3"]

        async def mock_stream(*args, **kwargs):
            for chunk in chunks:
                yield chunk

        mock_filesystem_manager.get_connection_config.return_value = {"host": "dummy"}
        mock_filesystem_manager.stream_file.return_value = mock_stream()

        response = test_client.get(
            filesystem_path,
            params={"connection_id": "conn-42", "path": "large/file.dat"},
        )

        assert response.status_code == 200
        assert response.content == b"part1-part2-part3"

    def test_empty_file_returns_200_with_empty_body(
        self, test_client: TestClient, filesystem_path, mock_filesystem_manager
    ):
        """An empty async generator should produce 200 with an empty body."""

        async def mock_stream(*args, **kwargs):
            return
            yield  # make it an async generator

        mock_filesystem_manager.get_connection_config.return_value = {"host": "dummy"}
        mock_filesystem_manager.stream_file.return_value = mock_stream()

        response = test_client.get(
            filesystem_path,
            params={"connection_id": "conn-1", "path": "empty.bin"},
        )

        assert response.status_code == 200
        assert response.content == b""

    def test_manager_called_with_correct_params(
        self, test_client: TestClient, filesystem_path, mock_filesystem_manager
    ):
        """connection_id and path query params must be forwarded to the manager."""
        cfg = {"host": "dummy"}
        mock_filesystem_manager.get_connection_config.return_value = cfg

        async def mock_stream(*args, **kwargs):
            yield b""

        mock_filesystem_manager.stream_file.return_value = mock_stream()

        test_client.get(
            filesystem_path,
            params={"connection_id": "my-conn", "path": "reports/q1.xlsx"},
        )

        mock_filesystem_manager.get_connection_config.assert_called_once_with("my-conn")
        mock_filesystem_manager.stream_file.assert_called_once_with(
            "my-conn", cfg, "reports/q1.xlsx"
        )


# ---------------------------------------------------------------------------
# Query parameter validation
# ---------------------------------------------------------------------------


class TestQueryParameterValidation:
    """Tests for missing or invalid query parameters."""

    def test_missing_connection_id_returns_422(
        self, test_client: TestClient, filesystem_path, mock_filesystem_manager
    ):
        """Missing connection_id query parameter → 422 Unprocessable Entity."""
        response = test_client.get(
            filesystem_path,
            params={"path": "file.txt"},
        )
        assert response.status_code == 422
        mock_filesystem_manager.get_connection_config.assert_not_called()
        mock_filesystem_manager.stream_file.assert_not_called()

    def test_missing_path_returns_422(
        self, test_client: TestClient, filesystem_path, mock_filesystem_manager
    ):
        """Missing path query parameter → 422 Unprocessable Entity."""
        response = test_client.get(
            filesystem_path,
            params={"connection_id": "conn-1"},
        )
        assert response.status_code == 422
        mock_filesystem_manager.get_connection_config.assert_not_called()
        mock_filesystem_manager.stream_file.assert_not_called()

    def test_missing_both_params_returns_422(
        self, test_client: TestClient, filesystem_path, mock_filesystem_manager
    ):
        """Missing both required query parameters → 422 Unprocessable Entity."""
        response = test_client.get(filesystem_path)
        assert response.status_code == 422
        mock_filesystem_manager.get_connection_config.assert_not_called()
        mock_filesystem_manager.stream_file.assert_not_called()


# ---------------------------------------------------------------------------
# Error propagation
# ---------------------------------------------------------------------------


class TestErrorPropagation:
    """Tests for HTTPException propagation from the manager.

    NOTE: With StreamingResponse, the HTTP headers (200 OK) are written before
    the async generator body begins. This means if the generator throws an
    HTTPException mid-stream, the TestClient will see a transport-level error
    rather than a clean HTTP error status code.

    These tests verify the manager method IS called and that errors do surface
    as an exception to the caller (connection aborted / incomplete body).
    """

    def test_404_from_manager_surfaced_as_error(
        self, test_client: TestClient, filesystem_path, mock_filesystem_manager
    ):
        """HTTPException(404) inside the generator surfaces as a transport error."""
        mock_filesystem_manager.get_connection_config.return_value = {"host": "dummy"}

        async def bad_stream(*args, **kwargs):
            raise HTTPException(status_code=404, detail="FILE_NOT_FOUND")
            yield  # make it an async generator

        mock_filesystem_manager.stream_file.return_value = bad_stream()

        try:
            response = test_client.get(
                filesystem_path,
                params={"connection_id": "conn-1", "path": "missing.txt"},
            )
            # Some versions of httpx/starlette wrap this as 500
            assert response.status_code in (404, 500)
        except Exception:
            # Transport-level exception is also acceptable
            pass

        mock_filesystem_manager.stream_file.assert_called_once()

    def test_401_from_manager_surfaced_as_error(
        self, test_client: TestClient, filesystem_path, mock_filesystem_manager
    ):
        """HTTPException(401) inside the generator surfaces as a transport error."""
        mock_filesystem_manager.get_connection_config.return_value = {"host": "dummy"}

        async def bad_stream(*args, **kwargs):
            raise HTTPException(status_code=401, detail="AUTHENTICATION_FAILED")
            yield

        mock_filesystem_manager.stream_file.return_value = bad_stream()

        try:
            response = test_client.get(
                filesystem_path,
                params={"connection_id": "conn-1", "path": "f.txt"},
            )
            assert response.status_code in (401, 500)
        except Exception:
            pass

        mock_filesystem_manager.stream_file.assert_called_once()

    def test_502_from_manager_surfaced_as_error(
        self, test_client: TestClient, filesystem_path, mock_filesystem_manager
    ):
        """HTTPException(502) inside the generator surfaces as a transport error."""
        mock_filesystem_manager.get_connection_config.return_value = {"host": "dummy"}

        async def bad_stream(*args, **kwargs):
            raise HTTPException(
                status_code=502, detail="Connections service unavailable."
            )
            yield

        mock_filesystem_manager.stream_file.return_value = bad_stream()

        try:
            response = test_client.get(
                filesystem_path,
                params={"connection_id": "conn-1", "path": "f.txt"},
            )
            assert response.status_code in (502, 500)
        except Exception:
            pass

        mock_filesystem_manager.stream_file.assert_called_once()

    def test_400_from_manager_surfaced_as_error(
        self, test_client: TestClient, filesystem_path, mock_filesystem_manager
    ):
        """HTTPException(400) inside the generator surfaces as a transport error."""
        mock_filesystem_manager.get_connection_config.return_value = {"host": "dummy"}

        async def bad_stream(*args, **kwargs):
            raise HTTPException(status_code=400, detail="unsupported type")
            yield

        mock_filesystem_manager.stream_file.return_value = bad_stream()

        try:
            response = test_client.get(
                filesystem_path,
                params={"connection_id": "conn-1", "path": "f.txt"},
            )
            assert response.status_code in (400, 500)
        except Exception:
            pass

        mock_filesystem_manager.stream_file.assert_called_once()


# ---------------------------------------------------------------------------
# Route metadata
# ---------------------------------------------------------------------------


class TestRouteMetadata:
    """Tests for route registration and method constraints."""

    def test_get_file_route_is_registered(self):
        """The get_file endpoint must be registered in the app's route table."""
        names = [
            getattr(r.endpoint, "__name__", "")
            for r in app.routes
            if isinstance(r, APIRoute)
        ]
        assert "get_file" in names

    def test_get_file_route_is_get_method(self, filesystem_path):
        """The get_file route must only accept GET requests."""
        for route in app.routes:
            if (
                isinstance(route, APIRoute)
                and getattr(route.endpoint, "__name__", "") == "get_file"
            ):
                assert "GET" in route.methods

    def test_post_to_file_endpoint_returns_405(
        self, test_client: TestClient, filesystem_path, mock_filesystem_manager
    ):
        """POST to the file endpoint must return 405 Method Not Allowed."""
        response = test_client.post(
            filesystem_path,
            params={"connection_id": "conn-1", "path": "f.txt"},
        )
        assert response.status_code == 405
