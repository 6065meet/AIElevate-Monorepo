"""Generic Azure Key Vault manager for key-value operations."""

from library_ai_logging.logging_config import setup_logging

from library_ai_akv_client.akv_service_client import AKVService, LoadedSecret


class AKVManager:
    """Generic Azure Key Vault manager for storing/retrieving key-value pairs."""

    def __init__(self, service_name: str = "library-ai-akv-client"):
        """Initialize with an AKV service instance."""
        self.logger = setup_logging(service_name)
        self._akv = AKVService()

    def get_value(self, key: str, *, use_cache: bool = True) -> str | None:
        """Get a value by key from AKV."""
        try:
            secret: LoadedSecret | None = self._akv.get_secret(key, use_cache=use_cache)
            if secret is None:
                self.logger.debug(f"Key '{key}' not found in AKV")
                return None

            self.logger.debug(f"Successfully retrieved value for key: {key}")
            return secret.value
        except Exception as e:
            self.logger.warning(f"Failed to get value for key '{key}': {e}")
            return None

    def set_value(self, key: str, value: str) -> bool:
        """Set a key-value pair in AKV."""
        try:
            version = self._akv.set_secret(key, value)
            self.logger.info(
                f"Successfully stored value for key: {key}, version: {version}"
                )
            return True
        except Exception as e:
            self.logger.error(f"Failed to store value for key '{key}': {e}")
            return False

    def delete_value(self, key: str) -> bool:
        """Delete a key-value pair from AKV."""
        try:
            self._akv.delete_secret(key)
            self.logger.info(f"Successfully deleted key: {key}")
            return True
        except Exception as e:
            self.logger.error(f"Failed to delete key '{key}': {e}")
            return False
