"""Unit tests for FilesystemManager."""

from unittest.mock import AsyncMock, MagicMock

import pytest
from fastapi import HTTPException
from httpx import HTTPStatusError, Response

import app.managers.filesystem_manager as fm_mod
from app.managers.filesystem_manager import FilesystemManager

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


async def _collect(gen) -> list[bytes]:
    """Drain an async generator and return all chunks."""
    chunks = []
    async for chunk in gen:
        chunks.append(chunk)
    return chunks


def _make_http_status_error(status_code: int, detail: str = "") -> HTTPStatusError:
    """Create a mocked HTTPStatusError for testing."""
    response = MagicMock(spec=Response)
    response.status_code = status_code
    response.text = detail
    return HTTPStatusError(message=detail, request=MagicMock(), response=response)


def _mock_connection_dict(
    ctype="smb",
    host="myhost",
    username="myuser",
    share="myshare",
    password="pw",
    port=445,
    domain=None,
) -> dict:
    """Return a mock connection dictionary as returned by ConnectionsServiceClient."""
    config = {
        "host": host,
        "username": username,
        "share": share,
        "password": password,
        "port": port,
    }
    if domain:
        config["domain"] = domain

    return {
        "type": ctype,
        "config": config,
    }


# ---------------------------------------------------------------------------
# Fixtures
# ---------------------------------------------------------------------------


@pytest.fixture
def mock_connections_client():
    """Fixture providing a mocked connections client."""
    client = MagicMock()
    client.get_connection = AsyncMock()
    return client


@pytest.fixture
def mock_fs_service():
    """Fixture providing a mocked filesystem service."""
    svc = MagicMock()
    svc.stream_file = MagicMock()
    return svc


@pytest.fixture
def manager(mock_connections_client, mock_fs_service) -> FilesystemManager:
    """Fixture providing a FilesystemManager instance with mocked dependencies."""
    return FilesystemManager(
        connections_client=mock_connections_client,
        filesystem_service=mock_fs_service,
    )


# ---------------------------------------------------------------------------
# get_connection_config tests
# ---------------------------------------------------------------------------


class TestGetConnectionConfig:
    """Tests for the get_connection_config method."""

    @pytest.mark.asyncio
    async def test_connection_not_found_raises_404(
        self, manager, mock_connections_client
    ):
        """Test that a 404 from connections service raises HTTP 404."""
        mock_connections_client.get_connection.side_effect = _make_http_status_error(
            404
        )

        with pytest.raises(HTTPException) as ei:
            await manager.get_connection_config("conn-123")

        assert ei.value.status_code == 404

    @pytest.mark.asyncio
    async def test_connections_service_error_raises_502(
        self, manager, mock_connections_client
    ):
        """Test that a 503 from connections service raises HTTP 502."""
        mock_connections_client.get_connection.side_effect = _make_http_status_error(
            503
        )

        with pytest.raises(HTTPException) as ei:
            await manager.get_connection_config("conn-xyz")

        assert ei.value.status_code == 502

    @pytest.mark.asyncio
    async def test_unsupported_type_raises_400(self, manager, mock_connections_client):
        """Test that unsupported connection type raises HTTP 400."""
        mock_connections_client.get_connection.return_value = _mock_connection_dict(
            ctype="ftp"
        )

        with pytest.raises(HTTPException) as ei:
            await manager.get_connection_config("conn-1")

        assert ei.value.status_code == 400
        assert "only 'smb' is supported" in ei.value.detail

    @pytest.mark.asyncio
    async def test_missing_host_raises_400(self, manager, mock_connections_client):
        """Test that missing host raises HTTP 400."""
        mock_connections_client.get_connection.return_value = _mock_connection_dict(
            host=""
        )

        with pytest.raises(HTTPException) as ei:
            await manager.get_connection_config("conn-1")

        assert ei.value.status_code == 400

    @pytest.mark.asyncio
    async def test_missing_username_raises_400(self, manager, mock_connections_client):
        """Test that missing username raises HTTP 400."""
        mock_connections_client.get_connection.return_value = _mock_connection_dict(
            username=""
        )

        with pytest.raises(HTTPException) as ei:
            await manager.get_connection_config("conn-1")

        assert ei.value.status_code == 400

    @pytest.mark.asyncio
    async def test_missing_share_raises_400(self, manager, mock_connections_client):
        """Test that missing share raises HTTP 400."""
        mock_connections_client.get_connection.return_value = _mock_connection_dict(
            share=""
        )

        with pytest.raises(HTTPException) as ei:
            await manager.get_connection_config("conn-1")

        assert ei.value.status_code == 400

    @pytest.mark.asyncio
    async def test_valid_config_returns_dict(self, manager, mock_connections_client):
        """Test that valid config returns the config dictionary."""
        expected = {
            "host": "fileserver",
            "username": "alice",
            "share": "docs",
            "password": "secret",
            "port": 445,
        }
        mock_connections_client.get_connection.return_value = _mock_connection_dict(
            host="fileserver",
            username="alice",
            share="docs",
            password="secret",
            port=445,
        )

        cfg = await manager.get_connection_config("conn-1")
        assert cfg == expected


# ---------------------------------------------------------------------------
# check_path_exists tests
# ---------------------------------------------------------------------------


class TestCheckPathExists:
    """Tests for the check_path_exists method."""

    @pytest.mark.asyncio
    async def test_check_path_exists_success(
        self, manager, mock_connections_client, mock_fs_service
    ):
        """Test successful path existence check."""
        cfg = {"host": "h", "username": "u", "share": "s", "password": "p"}
        mock_fs_service.check_path_exists = AsyncMock()

        await manager.check_path_exists("conn-1", cfg, "file.txt")

        mock_fs_service.check_path_exists.assert_called_once_with(
            host="h",
            username="u",
            password="p",
            share="s",
            path="file.txt",
        )

    @pytest.mark.asyncio
    async def test_file_not_found_raises_404(
        self, manager, mock_connections_client, mock_fs_service
    ):
        """Test that file not found error raises HTTP 404."""
        cfg = {"host": "h", "username": "u", "share": "s", "password": "p"}
        mock_fs_service.check_path_exists = AsyncMock(
            side_effect=RuntimeError("STATUS_NO_SUCH_FILE")
        )

        with pytest.raises(HTTPException) as ei:
            await manager.check_path_exists("conn-1", cfg, "missing.txt")

        assert ei.value.status_code == 404
        assert ei.value.detail == "FILE_NOT_FOUND"

    @pytest.mark.asyncio
    async def test_no_such_file_or_directory_raises_404(
        self, manager, mock_connections_client, mock_fs_service
    ):
        """Test that 'No such file or directory' error raises HTTP 404."""
        cfg = {"host": "h", "username": "u", "share": "s", "password": "p"}
        mock_fs_service.check_path_exists = AsyncMock(
            side_effect=RuntimeError("Error checking file:No such file or directory")
        )

        with pytest.raises(HTTPException) as ei:
            await manager.check_path_exists("conn-1", cfg, "missing.txt")

        assert ei.value.status_code == 404
        assert ei.value.detail == "FILE_NOT_FOUND"

    @pytest.mark.asyncio
    async def test_logon_failure_raises_401(
        self, manager, mock_connections_client, mock_fs_service
    ):
        """Test that logon failure error raises HTTP 401."""
        cfg = {"host": "h", "username": "u", "share": "s", "password": "p"}
        mock_fs_service.check_path_exists = AsyncMock(
            side_effect=RuntimeError("STATUS_LOGON_FAILURE")
        )

        with pytest.raises(HTTPException) as ei:
            await manager.check_path_exists("conn-1", cfg, "file.txt")

        assert ei.value.status_code == 401
        assert ei.value.detail == "AUTHENTICATION_FAILED"

    @pytest.mark.asyncio
    async def test_other_exception_raises_500(
        self, manager, mock_connections_client, mock_fs_service
    ):
        """Test that other exceptions raise HTTP 500."""
        cfg = {"host": "h", "username": "u", "share": "s", "password": "p"}
        mock_fs_service.check_path_exists = AsyncMock(
            side_effect=RuntimeError("Some other error")
        )

        with pytest.raises(HTTPException) as ei:
            await manager.check_path_exists("conn-1", cfg, "file.txt")

        assert ei.value.status_code == 500
        assert "Some other error" in ei.value.detail


# ---------------------------------------------------------------------------
# stream_file tests
# ---------------------------------------------------------------------------


class TestStreamFile:
    """Tests for the stream_file method."""

    @pytest.mark.asyncio
    async def test_host_modified_when_port_not_default(
        self, manager, mock_connections_client, mock_fs_service
    ):
        """When port != 445, it should be appended to host string."""
        cfg = {
            "host": "fileserver",
            "username": "alice",
            "share": "docs",
            "password": "secret",
            "port": 4455,
        }

        async def mock_stream(**kwargs):
            yield b"data"

        mock_fs_service.stream_file.return_value = mock_stream()

        await _collect(manager.stream_file("conn-1", cfg, "file.txt"))

        mock_fs_service.stream_file.assert_called_once_with(
            host="fileserver:4455",  # port appended
            username="alice",
            password="secret",
            share="docs",
            path="file.txt",
            # No domain or port arguments
        )

    @pytest.mark.asyncio
    async def test_domain_prefixed_to_username(
        self, manager, mock_connections_client, mock_fs_service
    ):
        """When domain is provided, username becomes ."""
        cfg = {
            "host": "fileserver",
            "username": "alice",
            "share": "docs",
            "password": "secret",
            "port": 445,
            "domain": "WORKGROUP",
        }

        async def mock_stream(**kwargs):
            yield b"data"

        mock_fs_service.stream_file.return_value = mock_stream()

        await _collect(manager.stream_file("conn-1", cfg, "file.txt"))

        mock_fs_service.stream_file.assert_called_once_with(
            host="fileserver",
            username="WORKGROUP\\alice",  # domain prefixed
            password="secret",
            share="docs",
            path="file.txt",
        )

    @pytest.mark.asyncio
    async def test_both_port_and_domain_handled(
        self, manager, mock_connections_client, mock_fs_service
    ):
        """Both port and domain transformations should be applied."""
        cfg = {
            "host": "fileserver",
            "username": "alice",
            "share": "docs",
            "password": "secret",
            "port": 4455,
            "domain": "WORKGROUP",
        }

        async def mock_stream(**kwargs):
            yield b"data"

        mock_fs_service.stream_file.return_value = mock_stream()

        await _collect(manager.stream_file("conn-1", cfg, "file.txt"))

        mock_fs_service.stream_file.assert_called_once_with(
            host="fileserver:4455",
            username="WORKGROUP\\alice",
            password="secret",
            share="docs",
            path="file.txt",
        )

    @pytest.mark.asyncio
    async def test_file_not_found_raises_404(
        self, manager, mock_connections_client, mock_fs_service
    ):
        """Test that file not found error raises HTTP 404."""
        cfg = {"host": "h", "username": "u", "share": "s", "password": "p"}

        async def bad_stream(**kwargs):
            raise RuntimeError("STATUS_NO_SUCH_FILE")
            yield

        mock_fs_service.stream_file.return_value = bad_stream()

        with pytest.raises(HTTPException) as ei:
            await _collect(manager.stream_file("conn-1", cfg, "missing.txt"))

        assert ei.value.status_code == 404
        assert ei.value.detail == "FILE_NOT_FOUND"

    @pytest.mark.asyncio
    async def test_no_such_file_or_directory_raises_404(
        self, manager, mock_connections_client, mock_fs_service
    ):
        """Test that 'No such file or directory' error raises HTTP 404."""
        cfg = {"host": "h", "username": "u", "share": "s", "password": "p"}

        async def bad_stream(**kwargs):
            raise RuntimeError("Error checking file: No such file or directory")
            yield

        mock_fs_service.stream_file.return_value = bad_stream()

        with pytest.raises(HTTPException) as ei:
            await _collect(manager.stream_file("conn-1", cfg, "missing.txt"))

        assert ei.value.status_code == 404
        assert ei.value.detail == "FILE_NOT_FOUND"

    @pytest.mark.asyncio
    async def test_logon_failure_raises_401(
        self, manager, mock_connections_client, mock_fs_service
    ):
        """Test that logon failure error raises HTTP 401."""
        cfg = {"host": "h", "username": "u", "share": "s", "password": "p"}

        async def bad_stream(**kwargs):
            raise RuntimeError("STATUS_LOGON_FAILURE")
            yield

        mock_fs_service.stream_file.return_value = bad_stream()

        with pytest.raises(HTTPException) as ei:
            await _collect(manager.stream_file("conn-1", cfg, "file.txt"))

        assert ei.value.status_code == 401
        assert ei.value.detail == "AUTHENTICATION_FAILED"

    @pytest.mark.asyncio
    async def test_other_exception_raises_500(
        self, manager, mock_connections_client, mock_fs_service
    ):
        """Test that other exceptions raise HTTP 500."""
        cfg = {"host": "h", "username": "u", "share": "s", "password": "p"}

        async def bad_stream(**kwargs):
            raise RuntimeError("Some other error")
            yield

        mock_fs_service.stream_file.return_value = bad_stream()

        with pytest.raises(HTTPException) as ei:
            await _collect(manager.stream_file("conn-1", cfg, "file.txt"))

        assert ei.value.status_code == 500
        assert "Some other error" in ei.value.detail


# ---------------------------------------------------------------------------
# Logging
# ---------------------------------------------------------------------------


class TestLogging:
    """Tests for logging behavior."""

    @pytest.mark.asyncio
    async def test_success_logged(
        self, manager, mock_connections_client, mock_fs_service, monkeypatch
    ):
        """Test that successful stream logs info with extra data."""
        cfg = {"host": "h", "username": "u", "share": "s", "password": "p"}

        async def mock_stream(**kwargs):
            yield b"data"

        mock_fs_service.stream_file.return_value = mock_stream()

        mock_logger = MagicMock()
        monkeypatch.setattr(fm_mod, "logger", mock_logger)

        await _collect(manager.stream_file("conn-1", cfg, "f.txt"))

        mock_logger.info.assert_called_once()
        extra = mock_logger.info.call_args[1]["extra"]

        assert extra["connection_id"] == "conn-1"
        assert extra["path"] == "f.txt"
        assert extra["success"] is True
        assert "latency" in extra

    @pytest.mark.asyncio
    async def test_failure_logged(
        self, manager, mock_connections_client, mock_fs_service, monkeypatch
    ):
        """Test that failed stream logs info with extra data."""
        cfg = {"host": "h", "username": "u", "share": "s", "password": "p"}

        async def bad_stream(**kwargs):
            raise RuntimeError("STATUS_NO_SUCH_FILE")
            yield

        mock_fs_service.stream_file.return_value = bad_stream()

        mock_logger = MagicMock()
        monkeypatch.setattr(fm_mod, "logger", mock_logger)

        with pytest.raises(HTTPException):
            await _collect(manager.stream_file("conn-1", cfg, "f.txt"))

        mock_logger.info.assert_called_once()
        extra = mock_logger.info.call_args[1]["extra"]

        assert extra["connection_id"] == "conn-1"
        assert extra["path"] == "f.txt"
        assert extra["success"] is False
        assert "latency" in extra


# ---------------------------------------------------------------------------
# Full streaming
# ---------------------------------------------------------------------------


class TestFullStream:
    """Tests for full streaming functionality."""

    @pytest.mark.asyncio
    async def test_stream_yields_chunks(
        self, manager, mock_connections_client, mock_fs_service
    ):
        """Test that stream yields expected chunks."""
        cfg = {"host": "h", "username": "u", "share": "s", "password": "p"}

        expected = [b"a", b"b", b"c"]

        async def mock_stream(**kwargs):
            for c in expected:
                yield c

        mock_fs_service.stream_file.return_value = mock_stream()

        result = await _collect(manager.stream_file("conn-99", cfg, "big.bin"))
        assert result == expected
