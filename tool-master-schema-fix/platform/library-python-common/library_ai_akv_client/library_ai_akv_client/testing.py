"""Test and local-development secret provider implementations."""

from __future__ import annotations

import json
from dataclasses import dataclass
from typing import Any, TypeVar

from library_ai_akv_client.akv_service_client import (
    AKVSerializationError,
    LoadedSecret,
)

_JSON_CONTENT_TYPE = "application/json"
T = TypeVar("T")


@dataclass
class _StoredSecret:
    value: str
    version: str
    content_type: str | None = None


class InMemorySecretProvider:
    """AKV-compatible in-memory secret provider for tests and true local mode."""

    def __init__(self, initial_values: dict[str, str] | None = None) -> None:
        """Initialize the provider with optional string secret values."""
        self._secrets: dict[str, _StoredSecret] = {}
        for name, value in (initial_values or {}).items():
            self._secrets[name] = _StoredSecret(value=str(value), version="1")

    def get_secret(self, name: str, *, use_cache: bool = True) -> LoadedSecret | None:
        """Return a secret by name, or None when absent."""
        stored = self._secrets.get(name)
        if stored is None:
            return None
        return LoadedSecret(
            name=name,
            value=stored.value,
            version=stored.version,
            content_type=stored.content_type,
        )

    async def get_secret_async(
        self, name: str, *, use_cache: bool = True
    ) -> LoadedSecret | None:
        """Async variant of get_secret."""
        return self.get_secret(name, use_cache=use_cache)

    def set_secret(
        self,
        name: str,
        value: str,
        *,
        content_type: str | None = None,
        tags: dict[str, str] | None = None,
    ) -> str:
        """Set a secret value and return a monotonic string version."""
        previous = self._secrets.get(name)
        version = str(int(previous.version) + 1) if previous else "1"
        self._secrets[name] = _StoredSecret(
            value=value,
            version=version,
            content_type=content_type,
        )
        return version

    async def set_secret_async(
        self,
        name: str,
        value: str,
        *,
        content_type: str | None = None,
        tags: dict[str, str] | None = None,
    ) -> str:
        """Async variant of set_secret."""
        return self.set_secret(
            name,
            value,
            content_type=content_type,
            tags=tags,
        )

    def delete_secret(self, name: str) -> None:
        """Delete a secret if present."""
        self._secrets.pop(name, None)

    async def delete_secret_async(self, name: str) -> None:
        """Async variant of delete_secret."""
        self.delete_secret(name)

    def exists(self, name: str) -> bool:
        """Return whether a secret exists."""
        return name in self._secrets

    async def exists_async(self, name: str) -> bool:
        """Async variant of exists."""
        return self.exists(name)

    def clear_cache(self) -> None:
        """Match AKVService cache API; in-memory storage has no separate cache."""
        return None

    async def aclose(self) -> None:
        """Match async close contracts used by services."""
        return None

    def get_json(
        self,
        name: str,
        model: type[T] | None = None,
        *,
        use_cache: bool = True,
    ) -> tuple[T | dict[str, Any], str] | None:
        """Fetch a JSON secret and optionally parse it into a model."""
        secret = self.get_secret(name, use_cache=use_cache)
        if secret is None:
            return None

        try:
            payload = json.loads(secret.value or "{}")
        except ValueError as exc:
            raise AKVSerializationError(f"Secret '{name}' is not valid JSON.") from exc

        if model is None:
            return payload, secret.version

        try:
            obj = model.model_validate(payload)  # type: ignore[attr-defined]
            return obj, secret.version
        except Exception as exc:
            raise AKVSerializationError(
                f"Secret '{name}' JSON could not be parsed into {model.__name__}."
            ) from exc

    def set_json(
        self,
        name: str,
        obj: Any,
        *,
        content_type: str = _JSON_CONTENT_TYPE,
        tags: dict[str, str] | None = None,
    ) -> str:
        """Serialize an object as JSON and store it as a secret."""
        try:
            if hasattr(obj, "model_dump_json"):
                value = obj.model_dump_json()  # type: ignore[attr-defined]
            elif hasattr(obj, "model_dump"):
                value = json.dumps(obj.model_dump())  # type: ignore[attr-defined]
            else:
                value = json.dumps(obj)
        except Exception as exc:
            raise AKVSerializationError("Unable to serialize object to JSON.") from exc

        return self.set_secret(
            name,
            value,
            content_type=content_type,
            tags=tags,
        )
