"""Session management utilities."""

import json
import logging
import os
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any
from uuid import uuid4

from app.core.config import settings

logger = logging.getLogger(__name__)


class SessionManager:
    """Manage file-based sessions."""

    def __init__(self, session_folder: str | None = None):
        """Initialize session manager.

        Args:
            session_folder: Path to session storage folder

        """
        self.session_folder = Path(session_folder or settings.session_folder)
        self.session_folder.mkdir(parents=True, exist_ok=True)
        logger.info(f"SessionManager initialized with folder: {self.session_folder}")

    def create_session(
        self, user_email: str, user_data: dict[str, Any] | None = None
    ) -> str:
        """Create a new session.

        Args:
            user_email: Email of authenticated user
            user_data: Optional additional user data

        Returns:
            Session ID

        """
        session_id = str(uuid4())
        session_data = {
            "session_id": session_id,
            "user_email": user_email,
            "user_data": user_data or {},
            "created_at": datetime.utcnow().isoformat(),
            "expires_at": (datetime.utcnow() + timedelta(hours=24)).isoformat(),
        }

        session_file = self.session_folder / f"{session_id}.json"
        with open(session_file, "w") as f:
            json.dump(session_data, f, indent=2)

        logger.info(f"Created session {session_id} for user {user_email}")
        return session_id

    def get_session(self, session_id: str) -> dict[str, Any] | None:
        """Get session data by ID.

        Args:
            session_id: Session ID

        Returns:
            Session data or None if not found/expired

        """
        session_file = self.session_folder / f"{session_id}.json"

        if not session_file.exists():
            logger.debug(f"Session {session_id} not found")
            return None

        try:
            with open(session_file) as f:
                session_data = json.load(f)

            # Check if session is expired
            expires_at = datetime.fromisoformat(session_data["expires_at"])
            if datetime.utcnow() > expires_at:
                logger.info(f"Session {session_id} expired, deleting")
                self.delete_session(session_id)
                return None

            logger.debug(f"Retrieved session {session_id}")
            return session_data

        except (json.JSONDecodeError, KeyError) as e:
            logger.error(f"Error reading session {session_id}: {e}")
            return None

    def delete_session(self, session_id: str) -> bool:
        """Delete a session.

        Args:
            session_id: Session ID

        Returns:
            True if deleted, False if not found

        """
        session_file = self.session_folder / f"{session_id}.json"

        if session_file.exists():
            os.remove(session_file)
            logger.info(f"Deleted session {session_id}")
            return True

        logger.debug(f"Session {session_id} not found for deletion")
        return False

    def cleanup_expired_sessions(self) -> int:
        """Clean up all expired sessions.

        Returns:
            Number of sessions deleted

        """
        deleted_count = 0
        now = datetime.utcnow()

        for session_file in self.session_folder.glob("*.json"):
            try:
                with open(session_file) as f:
                    session_data = json.load(f)

                expires_at = datetime.fromisoformat(session_data["expires_at"])
                if now > expires_at:
                    os.remove(session_file)
                    deleted_count += 1

            except (json.JSONDecodeError, KeyError, OSError) as e:
                logger.error(f"Error processing session file {session_file}: {e}")
                continue

        logger.info(f"Cleaned up {deleted_count} expired sessions")
        return deleted_count


# Global session manager instance
session_manager = SessionManager()
