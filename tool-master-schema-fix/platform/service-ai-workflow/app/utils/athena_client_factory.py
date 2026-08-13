"""Shared Athena connection validation and client construction helpers."""

from __future__ import annotations

import inspect
from collections.abc import Mapping
from dataclasses import dataclass
from typing import Any
from urllib.parse import urlsplit, urlunsplit

from library_ai_athena_api import AthenaApiClient
from library_ai_auth import OAuthClientCredentialsAuth
from library_ai_connections_client.connections_service_client import (
    ConnectionsServiceClient,
)


class AthenaConnectionConfigurationError(RuntimeError):
    """Raised when an Athena API connection is missing required configuration."""


@dataclass(frozen=True)
class AthenaConnectionSettings:
    """Validated Athena connection settings used by Athena workflow clients."""

    connection_id: str
    base_url: str
    practice_id: str
    token_url: str
    client_id: str
    client_secret: str
    scopes: tuple[str, ...] | None
    last_processed_at: str | None = None


class AthenaClientBundle:
    """Runtime Athena clients plus lifecycle-owned auth and connection context."""

    def __init__(
        self,
        *,
        connection_id: str = "",
        base_url: str = "",
        practice_id: str = "",
        last_processed_at: str | None = None,
        api_client: Any,
        fhir_client: Any,
        auth: Any,
        context: dict[str, Any] | None = None,
    ) -> None:
        """Initialize a resolved Athena client bundle."""
        self.connection_id = connection_id
        self.base_url = base_url
        self.practice_id = practice_id
        self.last_processed_at = last_processed_at
        self.api_client = api_client
        self.fhir_client = fhir_client
        self.auth = auth
        self.context = {
            "connection_id": connection_id,
            "base_url": base_url,
            "practice_id": str(practice_id),
            "last_processed_at": last_processed_at,
            **(context or {}),
        }

    async def close(self) -> None:
        """Close clients created by the factory."""
        close_api = getattr(self.api_client, "close", None)
        if close_api is not None:
            result = close_api()
            if inspect.isawaitable(result):
                await result

        close_auth = getattr(self.auth, "aclose", None)
        if close_auth is not None:
            result = close_auth()
            if inspect.isawaitable(result):
                await result


class AthenaConnectionResolver:
    """Load and validate Athena API connection-manager configuration."""

    def __init__(
        self,
        connections_client: ConnectionsServiceClient | None = None,
    ) -> None:
        """Initialize the resolver with a connections service client."""
        self.connections_client = connections_client or ConnectionsServiceClient()

    async def resolve(self, connection_id: str) -> AthenaConnectionSettings:
        """Return validated Athena settings for the given connection id."""
        try:
            raw_connection = await self.connections_client.get_connection(connection_id)
        except Exception as exc:
            raise AthenaConnectionConfigurationError(
                f"Athena connection '{connection_id}' could not be loaded."
            ) from exc

        connection = self._unwrap_properties(raw_connection)
        config = self._unwrap_properties(connection.get("config") or {})
        auth = self._unwrap_properties(config.get("auth") or {})

        self._require_api_type(connection, config, connection_id)

        url = self._required_str(config, "url", connection_id, "config")
        base_url, practice_id = self._base_url_and_practice_id(
            url=url,
            connection_id=connection_id,
            connection=connection,
            config=config,
        )
        auth_type = self._required_str(
            auth,
            "type",
            connection_id,
            "config.auth",
        ).lower()
        if auth_type != "oauth2_client_credentials":
            raise AthenaConnectionConfigurationError(
                f"Athena connection '{connection_id}' must use "
                "config.auth.type='oauth2_client_credentials'."
            )

        return AthenaConnectionSettings(
            connection_id=connection_id,
            base_url=base_url,
            practice_id=practice_id,
            token_url=self._required_str(
                auth,
                "token_url",
                connection_id,
                "config.auth",
            ),
            client_id=self._required_str(
                auth,
                "client_id",
                connection_id,
                "config.auth",
            ),
            client_secret=self._required_str(
                auth,
                "client_secret",
                connection_id,
                "config.auth",
            ),
            scopes=self._scopes(auth.get("scopes") or auth.get("scope")),
            last_processed_at=self._first_optional_str(
                raw_connection,
                connection,
                config,
                key="last_processed_at",
            ),
        )

    @staticmethod
    def build_auth(settings: AthenaConnectionSettings) -> OAuthClientCredentialsAuth:
        """Build the OAuth2 client credentials auth object for Athena."""
        return OAuthClientCredentialsAuth(
            token_url=settings.token_url,
            client_id=settings.client_id,
            client_secret=settings.client_secret,
            scope=settings.scopes,
        )

    @classmethod
    def build_client(
        cls,
        settings: AthenaConnectionSettings,
    ) -> tuple[AthenaApiClient, OAuthClientCredentialsAuth]:
        """Build an Athena REST client and the auth object it owns."""
        auth = cls.build_auth(settings)
        client = AthenaApiClient(
            base_url=settings.base_url,
            auth=auth,
            practice_id=settings.practice_id,
        )
        return client, auth

    @classmethod
    def _require_api_type(
        cls,
        connection: dict[str, Any],
        config: dict[str, Any],
        connection_id: str,
    ) -> None:
        connection_type = cls._optional_str(connection.get("type"))
        config_type = cls._optional_str(config.get("type"))
        if connection_type == "api" or config_type == "api":
            return
        raise AthenaConnectionConfigurationError(
            f"Athena connection '{connection_id}' must be an API connection."
        )

    @classmethod
    def _base_url_and_practice_id(
        cls,
        *,
        url: str,
        connection_id: str,
        connection: dict[str, Any],
        config: dict[str, Any],
    ) -> tuple[str, str]:
        parts = urlsplit(url)
        if not parts.scheme or not parts.netloc or parts.query or parts.fragment:
            raise AthenaConnectionConfigurationError(
                f"Athena connection '{connection_id}' config.url must be an Athena "
                "base URL or practice-scoped URL."
            )

        path_parts = [segment for segment in parts.path.split("/") if segment]
        practice_id = cls._first_optional_str(
            config,
            connection,
            key="practice_id",
        ) or cls._first_optional_str(config, connection, key="practiceid")

        if len(path_parts) >= 2 and path_parts[-2] == "v1":
            url_practice_id = path_parts[-1]
            if practice_id is not None and practice_id != url_practice_id:
                raise AthenaConnectionConfigurationError(
                    f"Athena connection '{connection_id}' practice_id does not "
                    "match config.url practice ID."
                )
            practice_id = practice_id or url_practice_id
            path_parts = path_parts[:-2]

        if not practice_id:
            raise AthenaConnectionConfigurationError(
                f"Athena connection '{connection_id}' must provide config.practice_id "
                "or use config.url ending with '/v1/{practiceid}'."
            )

        if not practice_id.isdigit():
            raise AthenaConnectionConfigurationError(
                f"Athena connection '{connection_id}' practice ID must be numeric."
            )

        base_path = "/" + "/".join(path_parts) if path_parts else ""
        base_url = urlunsplit((parts.scheme, parts.netloc, base_path, "", "")).rstrip(
            "/"
        )
        return base_url, practice_id

    @staticmethod
    def _required_str(
        source: Mapping[str, Any],
        key: str,
        connection_id: str,
        path: str,
    ) -> str:
        value = source.get(key)
        if not isinstance(value, str) or not value.strip():
            raise AthenaConnectionConfigurationError(
                f"Athena connection '{connection_id}' is missing {path}.{key}."
            )
        return value.strip()

    @staticmethod
    def _optional_str(value: Any) -> str | None:
        if isinstance(value, str) and value.strip():
            return value.strip()
        return None

    @classmethod
    def _first_optional_str(cls, *sources: Mapping[str, Any], key: str) -> str | None:
        for source in sources:
            value = cls._optional_str(source.get(key))
            if value is not None:
                return value
        return None

    @staticmethod
    def _scopes(raw_scopes: Any) -> tuple[str, ...] | None:
        if isinstance(raw_scopes, str) and raw_scopes.strip():
            return (raw_scopes.strip(),)
        if isinstance(raw_scopes, list):
            scopes = tuple(
                str(scope).strip() for scope in raw_scopes if str(scope).strip()
            )
            if scopes:
                return scopes
        return None

    @staticmethod
    def _unwrap_properties(doc: Any) -> dict[str, Any]:
        if not isinstance(doc, dict):
            return {}

        properties = doc.get("properties")
        if isinstance(properties, dict):
            return properties

        return dict(doc)


class AthenaClientFactory:
    """Build shared-library Athena API and FHIR clients from one connection."""

    def __init__(
        self,
        connections_client: ConnectionsServiceClient | None = None,
        connection_resolver: AthenaConnectionResolver | None = None,
    ) -> None:
        """Initialize the factory with optional connection dependencies."""
        self.connection_resolver = connection_resolver or AthenaConnectionResolver(
            connections_client=connections_client
        )

    async def create(self, connection_id: str) -> AthenaClientBundle:
        """Resolve a connection and create Athena REST/FHIR clients."""
        settings = await self.connection_resolver.resolve(connection_id)
        api_client, auth = self.connection_resolver.build_client(settings)

        from library_ai_athena_api.fhir import AthenaFHIRClient

        return AthenaClientBundle(
            connection_id=settings.connection_id,
            base_url=settings.base_url,
            practice_id=settings.practice_id,
            last_processed_at=settings.last_processed_at,
            api_client=api_client,
            fhir_client=AthenaFHIRClient(api_client=api_client),
            auth=auth,
        )

    @classmethod
    def _connection_config(cls, connection: Mapping[str, Any]) -> dict[str, Any]:
        """Return a connection config block from a direct or wrapped document."""
        data = AthenaConnectionResolver._unwrap_properties(connection)
        config = data.get("config")
        if not isinstance(config, dict):
            raise AthenaConnectionConfigurationError(
                "Athena API connection is missing config."
            )
        return config

    @classmethod
    def _base_url_and_practice_id(
        cls,
        connection: Mapping[str, Any],
        config: Mapping[str, Any],
    ) -> tuple[str, str]:
        """Compatibility helper for parsing a base URL and practice id."""
        url = config.get("url")
        if not isinstance(url, str) or not url.strip():
            raise AthenaConnectionConfigurationError(
                "Athena API connection is missing config.url."
            )
        return AthenaConnectionResolver._base_url_and_practice_id(
            url=url,
            connection_id="Athena API connection",
            connection=AthenaConnectionResolver._unwrap_properties(connection),
            config=dict(config),
        )

    @staticmethod
    def _build_auth(auth_config: Any) -> OAuthClientCredentialsAuth | None:
        """Compatibility helper for constructing OAuth auth from config auth."""
        if not isinstance(auth_config, dict) or auth_config.get("type") == "none":
            return None
        if auth_config.get("type") != "oauth2_client_credentials":
            raise AthenaConnectionConfigurationError(
                "Athena API connections currently require oauth2_client_credentials "
                "auth or no auth."
            )

        settings = AthenaConnectionSettings(
            connection_id="athena-api-connection",
            base_url="",
            practice_id="0",
            token_url=str(auth_config["token_url"]),
            client_id=str(auth_config["client_id"]),
            client_secret=str(auth_config["client_secret"]),
            scopes=AthenaConnectionResolver._scopes(
                auth_config.get("scopes") or auth_config.get("scope")
            ),
        )
        return AthenaConnectionResolver.build_auth(settings)
