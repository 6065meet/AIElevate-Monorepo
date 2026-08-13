"""Tests for session management."""

import json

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
    # Create a session
    session_id = session_manager.create_session("test@example.com")

    # Manually modify the session to be expired
    session_file = tmp_path / f"{session_id}.json"
    with open(session_file) as f:
        session_data = json.load(f)

    session_data["expires_at"] = "2020-01-01T00:00:00"  # Expired date

    with open(session_file, "w") as f:
        json.dump(session_data, f)

    # Run cleanup
    deleted_count = session_manager.cleanup_expired_sessions()

    assert deleted_count == 1
    assert not session_file.exists()
