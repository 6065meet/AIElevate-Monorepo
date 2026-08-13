"""Tests for session management."""

import pytest

from app.auth.session import SessionManager


@pytest.fixture
def session_manager(tmp_path):
    """Create a session manager with temporary directory."""
    return SessionManager(session_folder=str(tmp_path))


def test_create_session(session_manager):
    """Test creating a new session."""
    user_email = "test@example.com"
    user_data = {"name": "Test User"}

    session_id = session_manager.create_session(user_email, user_data)

    assert session_id is not None
    assert len(session_id) == 36  # UUID length


def test_get_session(session_manager):
    """Test retrieving a session."""
    user_email = "test@example.com"
    user_data = {"name": "Test User"}

    session_id = session_manager.create_session(user_email, user_data)
    session_data = session_manager.get_session(session_id)

    assert session_data is not None
    assert session_data["user_email"] == user_email
    assert session_data["user_data"] == user_data
    assert "created_at" in session_data
    assert "expires_at" in session_data


def test_get_nonexistent_session(session_manager):
    """Test retrieving a session that doesn't exist."""
    session_data = session_manager.get_session("nonexistent-session-id")
    assert session_data is None


def test_delete_session(session_manager):
    """Test deleting a session."""
    user_email = "test@example.com"

    session_id = session_manager.create_session(user_email)
    result = session_manager.delete_session(session_id)

    assert result is True
    assert session_manager.get_session(session_id) is None


def test_delete_nonexistent_session(session_manager):
    """Test deleting a session that doesn't exist."""
    result = session_manager.delete_session("nonexistent-session-id")
    assert result is False


def test_cleanup_expired_sessions(session_manager, tmp_path):
    """Test cleaning up expired sessions."""
    from datetime import datetime, timedelta
    from unittest.mock import patch

    # Create a session
    session_id = session_manager.create_session("test@example.com")

    # Mock datetime to make the session appear expired
    from datetime import timezone

    expired_time = (  # 1 hour past expiry
        datetime.now(timezone.utc) + timedelta(hours=25)
    )

    with patch("app.auth.session.datetime") as mock_datetime:
        mock_datetime.now.return_value = expired_time
        mock_datetime.fromisoformat = datetime.fromisoformat

        # Run cleanup
        deleted_count = session_manager.cleanup_expired_sessions()

    assert deleted_count == 1

    # Verify session file was deleted
    session_file = tmp_path / f"{session_id}.json"
    assert not session_file.exists()
