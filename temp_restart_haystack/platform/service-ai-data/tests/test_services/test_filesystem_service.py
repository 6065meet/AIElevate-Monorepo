"""Unit tests for FilesystemService (SMB streaming)."""

from unittest.mock import MagicMock

import pytest

import app.services.filesystem_service as fs_mod
from app.services.filesystem_service import FilesystemService

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


async def _collect(gen) -> list[bytes]:
    """Consume an async generator and return all chunks."""
    chunks = []
    async for chunk in gen:
        chunks.append(chunk)
    return chunks


def _fake_open_file(read_side_effects: list):
    """Create a fake smbclient.open_file returning controlled reads."""

    def factory(unc_path, mode):
        mock_file = MagicMock()
        mock_file.read.side_effect = read_side_effects
        mock_file.__enter__ = lambda s: s
        mock_file.__exit__ = MagicMock(return_value=False)
        return mock_file

    return factory


def _patch_smb(monkeypatch, read_side_effects: list):
    """Patch smbclient helpers used by FilesystemService."""
    monkeypatch.setattr(fs_mod.smbclient, "register_session", MagicMock())
    monkeypatch.setattr(
        fs_mod.smbclient, "open_file", _fake_open_file(read_side_effects)
    )


# ---------------------------------------------------------------------------
# Fixtures
# ---------------------------------------------------------------------------


@pytest.fixture
def service() -> FilesystemService:
    """Return FilesystemService configured with a small chunk size."""
    return FilesystemService(chunk_size=4)


# ---------------------------------------------------------------------------
# __init__
# ---------------------------------------------------------------------------


class TestInit:
    """Tests for FilesystemService.__init__."""

    def test_default_chunk_size(self):
        """Verify default chunk size is 1MB."""
        svc = FilesystemService()
        assert svc.chunk_size == 1 * 1024 * 1024

    def test_custom_chunk_size(self):
        """Verify custom chunk size is stored."""
        svc = FilesystemService(chunk_size=512)
        assert svc.chunk_size == 512

    def test_chunk_size_zero_allowed(self):
        """Verify zero chunk size can be stored."""
        svc = FilesystemService(chunk_size=0)
        assert svc.chunk_size == 0


# ---------------------------------------------------------------------------
# stream_file – happy path
# ---------------------------------------------------------------------------


class TestStreamFileHappyPath:
    """Tests for successful streaming."""

    @pytest.mark.asyncio
    async def test_streams_single_chunk(self, service: FilesystemService, monkeypatch):
        """Verify a single chunk file is streamed correctly."""
        data = b"hello"
        _patch_smb(monkeypatch, [data, b""])

        chunks = await _collect(
            service.stream_file("host", "user", "pass", "share", "file.txt")
        )

        assert chunks == [data]

    @pytest.mark.asyncio
    async def test_streams_multiple_chunks(
        self, service: FilesystemService, monkeypatch
    ):
        """Verify multiple chunks are streamed sequentially."""
        _patch_smb(monkeypatch, [b"AAAA", b"BBBB", b"CC", b""])

        chunks = await _collect(
            service.stream_file("host", "user", "pass", "share", "big.bin")
        )

        assert chunks == [b"AAAA", b"BBBB", b"CC"]

    @pytest.mark.asyncio
    async def test_empty_file_yields_no_chunks(
        self, service: FilesystemService, monkeypatch
    ):
        """Verify empty file produces no chunks."""
        _patch_smb(monkeypatch, [b""])

        chunks = await _collect(
            service.stream_file("host", "user", "pass", "share", "empty.bin")
        )

        assert chunks == []

    @pytest.mark.asyncio
    async def test_register_session_called_with_correct_args(
        self, service: FilesystemService, monkeypatch
    ):
        """Verify smbclient.register_session receives correct parameters."""
        registered = {}

        def fake_register(host, *, username, password):
            registered["host"] = host
            registered["username"] = username
            registered["password"] = password

        monkeypatch.setattr(fs_mod.smbclient, "register_session", fake_register)
        monkeypatch.setattr(fs_mod.smbclient, "open_file", _fake_open_file([b""]))

        await _collect(
            service.stream_file("myhost", "myuser", "mypass", "share", "f.txt")
        )

        assert registered == {
            "host": "myhost",
            "username": "myuser",
            "password": "mypass",
        }

    @pytest.mark.asyncio
    async def test_unc_path_forward_slashes_converted(
        self, service: FilesystemService, monkeypatch
    ):
        """Verify forward slashes are converted in the UNC path."""
        opened_paths = []

        def capturing_open(unc_path, mode):
            opened_paths.append(unc_path)
            mock_file = MagicMock()
            mock_file.read.return_value = b""
            mock_file.__enter__ = lambda s: s
            mock_file.__exit__ = MagicMock(return_value=False)
            return mock_file

        monkeypatch.setattr(fs_mod.smbclient, "register_session", MagicMock())
        monkeypatch.setattr(fs_mod.smbclient, "open_file", capturing_open)

        await _collect(
            service.stream_file("srv", "u", "p", "myshare", "folder/sub/file.txt")
        )

        path = opened_paths[0]

        assert path.startswith("\\\\srv\\myshare\\")
        assert "folder" in path
        assert "file.txt" in path
        assert "/" not in path


# ---------------------------------------------------------------------------
# stream_file – error handling
# ---------------------------------------------------------------------------


class TestStreamFileErrors:
    """Tests for error propagation."""

    @pytest.mark.asyncio
    async def test_raises_on_register_session_failure(
        self, service: FilesystemService, monkeypatch
    ):
        """Verify exceptions from register_session propagate."""

        def bad_register(host, *, username, password):
            raise ConnectionError("SMB host unreachable")

        monkeypatch.setattr(fs_mod.smbclient, "register_session", bad_register)

        with pytest.raises(ConnectionError):
            await _collect(
                service.stream_file("bad-host", "user", "pass", "share", "f.txt")
            )

    @pytest.mark.asyncio
    async def test_raises_on_open_file_failure(
        self, service: FilesystemService, monkeypatch
    ):
        """Verify open_file exceptions propagate."""
        monkeypatch.setattr(fs_mod.smbclient, "register_session", MagicMock())

        def bad_open(unc_path, mode):
            raise FileNotFoundError("STATUS_NO_SUCH_FILE")

        monkeypatch.setattr(fs_mod.smbclient, "open_file", bad_open)

        with pytest.raises(FileNotFoundError):
            await _collect(
                service.stream_file("host", "user", "pass", "share", "gone.txt")
            )

    @pytest.mark.asyncio
    async def test_raises_on_read_failure_mid_stream(
        self, service: FilesystemService, monkeypatch
    ):
        """Verify read errors during streaming propagate."""
        _patch_smb(monkeypatch, [b"AAAA", OSError("I/O error")])

        with pytest.raises(OSError):
            await _collect(
                service.stream_file("host", "user", "pass", "share", "f.bin")
            )


# ---------------------------------------------------------------------------
# check_path_exists
# ---------------------------------------------------------------------------


class TestCheckPathExists:
    """Tests for check_path_exists."""

    @pytest.mark.asyncio
    async def test_check_path_exists_success(
        self, service: FilesystemService, monkeypatch
    ):
        """Verify successful stat call does not raise."""
        monkeypatch.setattr(fs_mod.smbclient, "register_session", MagicMock())
        monkeypatch.setattr(fs_mod.smbclient, "stat", MagicMock(return_value=True))

        await service.check_path_exists("host", "user", "pass", "share", "file.txt")

    @pytest.mark.asyncio
    async def test_check_path_exists_converts_slashes(
        self, service: FilesystemService, monkeypatch
    ):
        """Ensure forward slashes are converted in the final UNC path."""
        monkeypatch.setattr(fs_mod.smbclient, "register_session", MagicMock())

        mock_stat = MagicMock(return_value=True)
        monkeypatch.setattr(fs_mod.smbclient, "stat", mock_stat)

        await service.check_path_exists("host", "user", "pass", "share", "dir/file.txt")

        called_path = mock_stat.call_args[0][0]

        assert called_path.startswith("\\\\host\\share\\")
        assert "dir" in called_path
        assert "file.txt" in called_path
        assert "/" not in called_path
