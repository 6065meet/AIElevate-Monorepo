"""Session management utilities."""

import base64
import hashlib
import json
import os
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any
from uuid import uuid4

from cryptography.fernet import Fernet, InvalidToken
from library_ai_logging import setup_logging

from app.core.config import settings

logger = setup_logging(settings.service_name)


class SessionManager:
    """Manage file-based sessions with encryption."""

    def __init__(
        self, session_folder: str | None = None, secret_key: str | None = None
    ):
        """Initialize session manager.

        Args:
            session_folder: Path to session storage folder
            secret_key: Secret key for encryption (from settings if not provided)

        """
        self.session_folder = Path(session_folder or settings.session_folder)
        self.session_folder.mkdir(parents=True, exist_ok=True)

        # Derive encryption key from session secret
        secret = secret_key or settings.session_secret
        key = base64.urlsafe_b64encode(hashlib.sha256(secret.encode()).digest())
        self.cipher = Fernet(key)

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
            "created_at": datetime.now(timezone.utc).isoformat(),
            "expires_at": (
                datetime.now(timezone.utc) + timedelta(hours=24)
            ).isoformat(),
        }

        session_file = self.session_folder / f"{session_id}.json"

        # Encrypt session data
        session_json = json.dumps(session_data)
        encrypted_data = self.cipher.encrypt(session_json.encode())

        with open(session_file, "wb") as f:
            f.write(encrypted_data)

        logger.info(f"Created encrypted session {session_id} for user {user_email}")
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
            with open(session_file, "rb") as f:
                encrypted_data = f.read()

            # Decrypt session data
            decrypted_data = self.cipher.decrypt(encrypted_data)
            session_data = json.loads(decrypted_data)

            # Check if session is expired
            expires_at = datetime.fromisoformat(session_data["expires_at"])
            if expires_at.tzinfo is None:
                expires_at = expires_at.replace(tzinfo=timezone.utc)
            if datetime.now(timezone.utc) > expires_at:
                logger.info(f"Session {session_id} expired, deleting")
                self.delete_session(session_id)
                return None

            logger.debug(f"Retrieved session {session_id}")
            return session_data

        except (json.JSONDecodeError, KeyError, InvalidToken) as e:
            logger.error(f"Error reading or decrypting session {session_id}: {e}")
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

    def list_user_sessions(self, user_email: str) -> list[dict]:
        """List all active (non-expired) sessions for a given user.

        Args:
            user_email: Email address of the user

        Returns:
            List of session dicts with session_id, created_at, expires_at

        """
        sessions: list[dict] = []
        now = datetime.now(timezone.utc)

        for session_file in self.session_folder.glob("*.json"):
            try:
                with open(session_file, "rb") as f:
                    encrypted_data = f.read()

                decrypted_data = self.cipher.decrypt(encrypted_data)
                session_data = json.loads(decrypted_data)

                # Skip expired sessions
                expires_at = datetime.fromisoformat(session_data["expires_at"])
                if expires_at.tzinfo is None:
                    expires_at = expires_at.replace(tzinfo=timezone.utc)
                if now > expires_at:
                    continue

                # Only include sessions belonging to this user
                if session_data.get("user_email") != user_email:
                    continue

                sessions.append(
                    {
                        "session_id": session_data["session_id"],
                        "created_at": session_data["created_at"],
                        "expires_at": session_data["expires_at"],
                    }
                )
            except (json.JSONDecodeError, KeyError, InvalidToken) as e:
                logger.debug(
                    f"Skipping unreadable session file {session_file.name}: {e}"
                )
                continue

        return sorted(sessions, key=lambda s: s["created_at"], reverse=True)

    def cleanup_expired_sessions(self) -> int:
        """Clean up all expired sessions.

        Returns:
            Number of sessions deleted

        """
        deleted_count = 0
        now = datetime.now(timezone.utc)

        for session_file in self.session_folder.glob("*.json"):
            try:
                with open(session_file, "rb") as f:
                    encrypted_data = f.read()

                # Decrypt to check expiration
                decrypted_data = self.cipher.decrypt(encrypted_data)
                session_data = json.loads(decrypted_data)

                expires_at = datetime.fromisoformat(session_data["expires_at"])
                if expires_at.tzinfo is None:
                    expires_at = expires_at.replace(tzinfo=timezone.utc)
                if now > expires_at:
                    os.remove(session_file)
                    deleted_count += 1

            except (json.JSONDecodeError, KeyError, OSError, InvalidToken) as e:
                logger.error(f"Error processing session file {session_file}: {e}")
                continue

        logger.info(f"Cleaned up {deleted_count} expired sessions")
        return deleted_count


# Global session manager instance
session_manager = SessionManager()
