# app/services/akv_service.py
"""Generic Azure Key Vault secret service."""

import json
from dataclasses import dataclass
from typing import Any, TypeVar

from azure.core.exceptions import (
    ClientAuthenticationError,
    HttpResponseError,
    ResourceNotFoundError,
)
from azure.identity import DefaultAzureCredential
from azure.keyvault.secrets import KeyVaultSecret, SecretClient

from app.core.config import settings

_JSON_CONTENT_TYPE = "application/json"


class AKVServiceError(RuntimeError):
    """Base error for AKVService-related failures."""


class AKVSerializationError(AKVServiceError):
    """Raised when a secret could not be serialized or deserialized."""


@dataclass(frozen=True)
class LoadedSecret:
    """Container for a loaded secret and its metadata."""

    name: str
    value: str
    version: str
    content_type: str | None


T = TypeVar("T")


class AKVService:
    """Generic service for interacting with Azure Key Vault secrets."""

    def __init__(
        self,
        *,
        vault_name: str | None = settings.AKV_VAULT_NAME,
        credential: DefaultAzureCredential | None = None,
        enable_cache: bool = False,
    ) -> None:
        """Initialize the service with vault name and optional credential."""
        self._vault_url = f"https://{vault_name}.vault.azure.net/"
        self._client = SecretClient(
            vault_url=self._vault_url, credential=credential or DefaultAzureCredential()
        )
        self._enable_cache = enable_cache
        # cache by secret name
        self._cache: dict[str, tuple[str, str, str | None]] = (
            {}
        )  # name -> (version, value, ctype)

    # -------- core string APIs

    def get_secret(self, name: str, *, use_cache: bool = True) -> LoadedSecret | None:
        """Return the secret (as string) or None if not found."""
        if use_cache and self._enable_cache and name in self._cache:
            version, value, ctype = self._cache[name]
            return LoadedSecret(
                name=name, value=value, version=version, content_type=ctype
            )

        try:
            secret: KeyVaultSecret = self._client.get_secret(name)
        except ResourceNotFoundError:
            return None
        except (ClientAuthenticationError, HttpResponseError) as exc:
            raise AKVServiceError(f"Failed to get secret '{name}'.") from exc

        # Retrieve the value from environment variable override if set or from AKV
        value = settings.get_akv_override(name, secret.value)
        version = secret.properties.version
        ctype = secret.properties.content_type

        if self._enable_cache:
            self._cache[name] = (version, value, ctype)

        return LoadedSecret(name=name, value=value, version=version, content_type=ctype)

    def set_secret(
        self,
        name: str,
        value: str,
        *,
        content_type: str | None = None,
        tags: dict[str, str] | None = None,
    ) -> str:
        """Create or update a secret; returns the new version id."""
        try:
            secret = self._client.set_secret(
                name=name, value=value, content_type=content_type, tags=tags
            )
        except (ClientAuthenticationError, HttpResponseError) as exc:
            raise AKVServiceError(f"Failed to set secret '{name}'.") from exc

        version = secret.properties.version
        if self._enable_cache:
            self._cache[name] = (version, value, content_type)
        return version

    def delete_secret(self, name: str) -> None:
        """Delete a secret (soft-delete enabled vaults will retain it per policy)."""
        try:
            self._client.begin_delete_secret(name).wait()
        except ResourceNotFoundError:
            return
        except (ClientAuthenticationError, HttpResponseError) as exc:
            raise AKVServiceError(f"Failed to delete secret '{name}'.") from exc
        finally:
            self._cache.pop(name, None)

    def exists(self, name: str) -> bool:
        """Return True if the secret exists."""
        try:
            self._client.get_secret(name)
            return True
        except ResourceNotFoundError:
            return False
        except (ClientAuthenticationError, HttpResponseError) as exc:
            raise AKVServiceError(f"Failed to check existence for '{name}'.") from exc

    def clear_cache(self) -> None:
        """Clear the local secret cache."""
        self._cache.clear()

    # -------- JSON helpers (generic)

    def get_json(
        self, name: str, model: type[T] | None = None, *, use_cache: bool = True
    ) -> tuple[T | dict[str, Any], str] | None:
        """Fetch a secret, parse JSON, and (optionally) validate with a Pydantic model.

        Returns (obj, version) or None if not found.
        """
        secret = self.get_secret(name, use_cache=use_cache)
        if secret is None:
            return None
        try:
            payload = json.loads(secret.value or "{}")
        except ValueError as exc:
            raise AKVSerializationError(f"Secret '{name}' is not valid JSON.") from exc

        if model is None:
            return payload, secret.version

        # Pydantic v2 model expected (has model_validate)
        try:
            obj = model.model_validate(payload)  # type: ignore[attr-defined]
        except Exception as exc:  # keep generic to avoid importing pydantic
            raise AKVSerializationError(
                f"Secret '{name}' JSON could not be parsed into {model.__name__}."
            ) from exc

        return obj, secret.version

    def set_json(
        self,
        name: str,
        obj: Any,
        *,
        content_type: str = _JSON_CONTENT_TYPE,
        tags: dict[str, str] | None = None,
    ) -> str:
        """Serialize an object to JSON and store as a secret."""
        try:
            # Prefer Pydantic v2 API when available
            if hasattr(obj, "model_dump_json"):
                json_str = obj.model_dump_json()  # type: ignore[attr-defined]
            elif hasattr(obj, "model_dump"):
                # For Pydantic v1 -> dump then json.dumps
                json_str = json.dumps(obj.model_dump())  # type: ignore[attr-defined]
            else:
                json_str = json.dumps(obj)
        except Exception as exc:
            raise AKVSerializationError("Unable to serialize object to JSON.") from exc

        return self.set_secret(
            name=name, value=json_str, content_type=content_type, tags=tags
        )
