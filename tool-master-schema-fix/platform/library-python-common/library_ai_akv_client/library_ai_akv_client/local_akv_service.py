"""AKV-compatible provider backed by a local HTTP secret service."""

from __future__ import annotations

import json
from dataclasses import dataclass
from typing import Any, TypeVar

import httpx

from library_ai_akv_client.akv_service_client import (
    AKVSerializationError,
    LoadedSecret,
)

_JSON_CONTENT_TYPE = "application/json"
T = TypeVar("T")


@dataclass(frozen=True)
class _SecretPayload:
    value: str
    version: str
    content_type: str | None


class LocalAKVServiceError(RuntimeError):
    """Raised when a local AKV-compatible endpoint call fails."""


class LocalAKVService:
    """Secret provider using the local AKV-compatible HTTP API."""

    def __init__(
        self,
        *,
        base_url: str,
        timeout_s: float = 5.0,
        enable_cache: bool = False,
    ) -> None:
        """Initialize local AKV endpoint settings."""
        self._base_url = self._normalize_base_url(base_url)
        self._timeout_s = timeout_s
        self._enable_cache = enable_cache
        self._cache: dict[str, tuple[str, str, str | None]] = {}

    @staticmethod
    def _normalize_base_url(base_url: str) -> str:
        normalized = base_url.rstrip("/")
        if normalized.endswith("/api"):
            return normalized
        return f"{normalized}/api"

    def _secret_url(self, name: str) -> str:
        return f"{self._base_url}/secrets/{name}"

    @staticmethod
    def _parse_secret_payload(payload: dict[str, Any]) -> _SecretPayload:
        data = payload.get("data") or {}
        secret = data.get("secret") or {}
        return _SecretPayload(
            value=str(secret.get("value") or ""),
            version=str(secret.get("updatedAt") or ""),
            content_type=secret.get("contentType"),
        )

    @staticmethod
    def _extract_error_message(payload: dict[str, Any]) -> str | None:
        error = payload.get("error") or {}
        if not isinstance(error, dict):
            return None
        code = error.get("code")
        message = error.get("message")
        if code and message:
            return f"{code}: {message}"
        if message:
            return str(message)
        return None

    def _error_suffix(self, response: httpx.Response) -> str:
        try:
            message = self._extract_error_message(response.json())
        except ValueError:
            message = None
        return f" ({message})" if message else ""

    def get_secret(self, name: str, *, use_cache: bool = True) -> LoadedSecret | None:
        """Return secret metadata/value, or None when not found."""
        if use_cache and self._enable_cache and name in self._cache:
            version, value, ctype = self._cache[name]
            return LoadedSecret(
                name=name,
                value=value,
                version=version,
                content_type=ctype,
            )

        try:
            response = httpx.get(
                self._secret_url(name),
                params={"includeValue": "true"},
                timeout=self._timeout_s,
            )
        except httpx.HTTPError as exc:
            raise LocalAKVServiceError(f"Failed to get secret '{name}'.") from exc

        if response.status_code == 404:
            return None
        if response.status_code >= 400:
            raise LocalAKVServiceError(
                "Local AKV get failed for "
                f"'{name}' with status {response.status_code}"
                f"{self._error_suffix(response)}."
            )

        data = self._parse_secret_payload(response.json())
        if self._enable_cache:
            self._cache[name] = (data.version, data.value, data.content_type)

        return LoadedSecret(
            name=name,
            value=data.value,
            version=data.version,
            content_type=data.content_type,
        )

    async def get_secret_async(
        self, name: str, *, use_cache: bool = True
    ) -> LoadedSecret | None:
        """Async variant of get_secret."""
        if use_cache and self._enable_cache and name in self._cache:
            version, value, ctype = self._cache[name]
            return LoadedSecret(
                name=name,
                value=value,
                version=version,
                content_type=ctype,
            )

        async with httpx.AsyncClient(timeout=self._timeout_s) as client:
            try:
                response = await client.get(
                    self._secret_url(name),
                    params={"includeValue": "true"},
                )
            except httpx.HTTPError as exc:
                raise LocalAKVServiceError(f"Failed to get secret '{name}'.") from exc

        if response.status_code == 404:
            return None
        if response.status_code >= 400:
            raise LocalAKVServiceError(
                "Local AKV get failed for "
                f"'{name}' with status {response.status_code}"
                f"{self._error_suffix(response)}."
            )

        data = self._parse_secret_payload(response.json())
        if self._enable_cache:
            self._cache[name] = (data.version, data.value, data.content_type)

        return LoadedSecret(
            name=name,
            value=data.value,
            version=data.version,
            content_type=data.content_type,
        )

    def set_secret(
        self,
        name: str,
        value: str,
        *,
        content_type: str | None = None,
        tags: dict[str, str] | None = None,
    ) -> str:
        """Create or update a secret and return its version."""
        payload: dict[str, Any] = {"value": value}
        if content_type is not None:
            payload["contentType"] = content_type

        try:
            response = httpx.put(
                self._secret_url(name),
                json=payload,
                timeout=self._timeout_s,
            )
        except httpx.HTTPError as exc:
            raise LocalAKVServiceError(f"Failed to set secret '{name}'.") from exc

        if response.status_code >= 400:
            raise LocalAKVServiceError(
                "Local AKV set failed for "
                f"'{name}' with status {response.status_code}"
                f"{self._error_suffix(response)}."
            )

        parsed = self._parse_secret_payload(response.json())
        if self._enable_cache:
            self._cache[name] = (parsed.version, value, content_type)
        return parsed.version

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
        """Delete one secret."""
        try:
            response = httpx.delete(self._secret_url(name), timeout=self._timeout_s)
        except httpx.HTTPError as exc:
            raise LocalAKVServiceError(f"Failed to delete secret '{name}'.") from exc

        if response.status_code >= 400:
            raise LocalAKVServiceError(
                "Local AKV delete failed for "
                f"'{name}' with status {response.status_code}"
                f"{self._error_suffix(response)}."
            )
        self._cache.pop(name, None)

    async def delete_secret_async(self, name: str) -> None:
        """Async variant of delete_secret."""
        self.delete_secret(name)

    def exists(self, name: str) -> bool:
        """Return True when a secret exists."""
        return self.get_secret(name) is not None

    async def exists_async(self, name: str) -> bool:
        """Async variant of exists."""
        return await self.get_secret_async(name) is not None

    def clear_cache(self) -> None:
        """Clear local cache."""
        self._cache.clear()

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
        """Fetch JSON secret and optionally validate into a model."""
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
        data: Any,
        *,
        content_type: str = _JSON_CONTENT_TYPE,
        tags: dict[str, str] | None = None,
    ) -> str:
        """Serialize an object to JSON and store it as a secret."""
        try:
            if hasattr(data, "model_dump_json"):
                json_str = data.model_dump_json()  # type: ignore[attr-defined]
            elif hasattr(data, "model_dump"):
                json_str = json.dumps(data.model_dump())  # type: ignore[attr-defined]
            else:
                json_str = json.dumps(data)
        except Exception as exc:
            raise AKVSerializationError("Unable to serialize object to JSON.") from exc

        return self.set_secret(
            name=name,
            value=json_str,
            content_type=content_type,
            tags=tags,
        )
