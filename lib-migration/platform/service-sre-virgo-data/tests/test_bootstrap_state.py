"""Test bootstrap state management."""


from app.core.bootstrap_state import (
    BOOTSTRAP_MARKER_PATH,
    BOOTSTRAP_STATE_FILE,
    get_bootstrap_status,
    is_bootstrap_ready,
    mark_bootstrap_ready,
    set_bootstrap_status_complete,
    set_bootstrap_status_error,
    set_bootstrap_status_in_progress,
    set_bootstrap_status_not_started_if_unset,
)


def test_is_bootstrap_ready_false_by_default():
    """Test that bootstrap is not ready by default."""
    # Marker file shouldn't exist in clean test
    assert is_bootstrap_ready() is False


def test_mark_bootstrap_ready():
    """Test marking bootstrap as ready creates marker file."""
    mark_bootstrap_ready()
    assert BOOTSTRAP_MARKER_PATH.exists()
    assert is_bootstrap_ready() is True


def test_get_bootstrap_status_default():
    """Test getting default bootstrap status when file doesn't exist."""
    status = get_bootstrap_status()
    assert status["status"] == "not_started"
    assert status["error"] is None


def test_set_bootstrap_status_in_progress():
    """Test setting bootstrap status to in progress."""
    set_bootstrap_status_in_progress()
    
    status = get_bootstrap_status()
    assert status["status"] == "in_progress"
    assert status["error"] is None


def test_set_bootstrap_status_complete():
    """Test setting bootstrap status to complete."""
    set_bootstrap_status_complete()
    
    status = get_bootstrap_status()
    assert status["status"] == "complete"
    assert status["error"] is None


def test_set_bootstrap_status_error():
    """Test setting bootstrap status to error."""
    error_msg = "Test error message"
    set_bootstrap_status_error(error_msg)
    
    status = get_bootstrap_status()
    assert status["status"] == "error"
    assert status["error"] == error_msg


def test_set_bootstrap_status_not_started_if_unset():
    """Test setting status to not_started only if unset."""
    # When file doesn't exist
    set_bootstrap_status_not_started_if_unset()
    status = get_bootstrap_status()
    assert status["status"] == "not_started"
    
    # When file exists with a status
    set_bootstrap_status_in_progress()
    set_bootstrap_status_not_started_if_unset()
    status = get_bootstrap_status()
    assert status["status"] == "in_progress"  # Should not change


def test_get_bootstrap_status_with_corrupted_file():
    """Test getting bootstrap status when state file is corrupted."""
    # Create a corrupted state file
    with open(BOOTSTRAP_STATE_FILE, "w") as f:
        f.write("invalid json{")
    
    status = get_bootstrap_status()
    assert status["status"] == "not_started"
    assert status["error"] is None
