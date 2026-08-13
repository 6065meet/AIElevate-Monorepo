# app/managers/akv_manager.py
"""Generic Azure Key Vault manager for key-value operations."""

from library_ai_logging.logging_config import setup_logging

from app.services.akv_service import AKVService, LoadedSecret

logger = setup_logging("service-ai-data")


class AKVManager:
    """Generic Azure Key Vault manager for storing/retrieving key-value pairs."""

    def __init__(self, akv_service: AKVService):
        """Initialize with an AKV service instance."""
        self._akv = akv_service

    def get_value(self, key: str, *, use_cache: bool = True) -> str | None:
        """Get a value by key from AKV."""
        try:
            secret: LoadedSecret | None = self._akv.get_secret(key, use_cache=use_cache)
            if secret is None:
                logger.debug(f"Key '{key}' not found in AKV")
                return None

            logger.debug(f"Successfully retrieved value for key: {key}")
            return secret.value
        except Exception as e:
            logger.warning(f"Failed to get value for key '{key}': {e}")
            return None

    def set_value(self, key: str, value: str) -> bool:
        """Set a key-value pair in AKV."""
        try:
            version = self._akv.set_secret(key, value)
            logger.info(f"Successfully stored value for key: {key}, version: {version}")
            return True
        except Exception as e:
            logger.error(f"Failed to store value for key '{key}': {e}")
            return False

    def delete_value(self, key: str) -> bool:
        """Delete a key-value pair from AKV."""
        try:
            self._akv.delete_secret(key)
            logger.info(f"Successfully deleted key: {key}")
            return True
        except Exception as e:
            logger.error(f"Failed to delete key '{key}': {e}")
            return False
