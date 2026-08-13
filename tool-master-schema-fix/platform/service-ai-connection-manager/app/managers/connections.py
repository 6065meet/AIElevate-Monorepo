"""Manages Handling of Connections."""

import asyncio
import base64
import contextlib
import datetime
import ipaddress
import re
import socket
import time
import uuid
from urllib.parse import urlparse, urlunparse

import httpx
from library_ai_api_client.api_client import APIClient
from library_ai_data_client.data_service_client import (
    DataServiceClient,
    DataServiceUnavailable,
)
from library_ai_feature_flags import RELATIONAL_DB_FLAG, FeatureFlagClient
from library_ai_logging.logging_config import setup_logging  # type: ignore
from library_ai_relational_data_client import (
    RelationalDataServiceClient,
    RelationalDataServiceUnavailable,
)
from pydantic import BaseModel, ValidationError

from app.core.config import settings
from app.models.connections import (
    APIConfig,
    APIKeyAuthConfig,
    APIResponseAssertion,
    APITestConfig,
    BasicAuthConfig,
    BearerAuthConfig,
    Connection,
    ConnectionCreateRequest,
    ConnectionListResponse,
    ElasticsearchConfig,
    MongoDBConfig,
    NoAuthConfig,
    OAuth2ClientCredentialsAuthConfig,
    SMBConfig,
    SQLConfig,
    TestConnectionResult,
)
from app.services.connection_storage import (
    ElasticsearchConnectionStore,
    RelationalConnectionStore,
    now_utc_iso,
)
from app.services.database import DIALECT_MAPPING, database_service
from app.utils.crypto import EncryptionManager

from .exceptions import (
    ConnectionNotFoundException,
    ConnectionTestException,
    ConnectionTimeoutException,
    ConnectionUnavailableException,
    InvalidCredentialsException,
    SSRFProtectionException,
)

_ff_client = FeatureFlagClient(
    base_url=settings.FEATURE_FLAG_SERVICE_URL,
    service_name=settings.SERVICE_NAME,
    environment=settings.AILEVATE_CUSTOMER_ENVIRONMENT,
)

# ── SMB constants ──────────────────────────────────────────────────────────────
_SMB_CONNECT_TIMEOUT: int = 10  # seconds

_SMB_DIALECTS: dict[int, str] = {
    0x0202: "2.0.2",
    0x0210: "2.1",
    0x0300: "3.0",
    0x0302: "3.0.2",
    0x0311: "3.1.1",
}

# NT status codes / substrings that indicate authentication failure
_SMB_AUTH_ERROR_PHRASES: tuple[str, ...] = (
    "logon_failure",
    "status_logon_failure",
    "wrong_password",
    "status_wrong_password",
    "access_denied",
    "status_access_denied",
    "invalid credentials",
    "authentication",
    "ntlm",
)

# NT status codes / substrings that indicate share-not-found
_SMB_SHARE_ERROR_PHRASES: tuple[str, ...] = (
    "bad_network_name",
    "status_bad_network_name",
    "object_name_not_found",
)

_TYPE_ALIASES: dict[str, str] = {
    "es": "elasticsearch",
    "mongo": "mongodb",
}

_CONFIG_MODELS_BY_TYPE: dict[str, type[BaseModel]] = {
    "sql": SQLConfig,
    "smb": SMBConfig,
    "api": APIConfig,
    "elasticsearch": ElasticsearchConfig,
    "mongodb": MongoDBConfig,
}

_API_AUTH_MODELS_BY_TYPE: dict[str, type[BaseModel]] = {
    "none": NoAuthConfig,
    "bearer": BearerAuthConfig,
    "basic": BasicAuthConfig,
    "api_key": APIKeyAuthConfig,
    "oauth2_client_credentials": OAuth2ClientCredentialsAuthConfig,
}


class ConnectionManager:
    """Manages interactions with Connections."""

    def __init__(self):
        """Initialize ConnectionManager."""
        self.index_name = "connections"
        self.configuration_index_name = "connection_configurations"
        self.organization_index_name = "organizations"
        self.data = DataServiceClient()
        self.relational_data = RelationalDataServiceClient(
            base_url=settings.RELATIONAL_DATA_SERVICE_URL
        )
        self.logger = setup_logging()
        self.logger.info("ConnectionManager initialized")
        self.crypto = EncryptionManager(settings.CONNECTION_SECRET_KEY)
        self.es_store = ElasticsearchConnectionStore(
            self.data, self.index_name, self.organization_index_name
        )
        self.relational_store = RelationalConnectionStore(self.relational_data)

    async def close(self) -> None:
        """Close long-lived external clients owned by this manager."""
        await self.data.close()
        await self.relational_data.close()

    async def _use_relational_db(self) -> bool:
        """Return whether connection persistence should use relational-data."""
        return await _ff_client.is_enabled(RELATIONAL_DB_FLAG, default=False)

    async def _store(self):
        """Return the active storage adapter."""
        if await self._use_relational_db():
            return self.relational_store
        return ElasticsearchConnectionStore(
            self.data, self.index_name, self.organization_index_name
        )

    @staticmethod
    def _validate_relational_connection_id(doc_id: str) -> None:
        """Treat malformed relational IDs as missing resources."""
        try:
            uuid.UUID(doc_id)
        except ValueError as exc:
            raise ConnectionNotFoundException(f"Connection {doc_id} not found") from exc

    async def _validate_org_id_for_relational(self, org_id: str | None) -> None:
        """Enforce UUID format on org_id when relational storage is active.

        Elasticsearch document IDs can be arbitrary strings, so UUID validation
        is only meaningful (and required) for the PostgreSQL/relational backend.
        When the relational-DB feature flag is disabled this method is a no-op,
        allowing callers to pass any string (e.g. an ES document ID) as org_id.
        """
        if org_id is None or not await self._use_relational_db():
            return
        try:
            uuid.UUID(org_id)
        except ValueError as exc:
            raise ValueError(
                f"org_id must be a valid UUID when the relational DB feature is "
                f"enabled, got: {org_id!r}"
            ) from exc

    @staticmethod
    def _sanitize_payload_for_model(
        payload: dict,
        model: type[BaseModel],
    ) -> dict:
        """Strip stale fields that do not belong to a Pydantic model."""
        allowed_fields = set(model.model_fields)
        return {key: value for key, value in payload.items() if key in allowed_fields}

    def _sanitize_api_config(self, config: dict) -> dict:
        """Strip stale nested API auth/test fields before model hydration."""
        if isinstance(auth := config.get("auth"), dict):
            auth_type = auth.get("type")
            auth_model = (
                _API_AUTH_MODELS_BY_TYPE.get(auth_type)
                if isinstance(auth_type, str)
                else None
            )
            if auth_model is not None:
                config["auth"] = self._sanitize_payload_for_model(auth, auth_model)
            else:
                config.pop("auth", None)

        if isinstance(test := config.get("test"), dict):
            test = self._sanitize_payload_for_model(test, APITestConfig)
            assertions = test.get("assertions")
            if isinstance(assertions, list):
                test["assertions"] = [
                    (
                        self._sanitize_payload_for_model(
                            assertion, APIResponseAssertion
                        )
                        if isinstance(assertion, dict)
                        else assertion
                    )
                    for assertion in assertions
                ]
            config["test"] = test

        return config

    def _sanitize_config_for_type(self, connection_data: dict) -> dict:
        """Strip stale config fields that do not belong to the connection type."""
        connection_type = connection_data.get("type")
        config = connection_data.get("config")
        if not isinstance(connection_type, str) or not isinstance(config, dict):
            return connection_data

        normalized_type = _TYPE_ALIASES.get(connection_type, connection_type)
        connection_data["type"] = normalized_type
        config["type"] = normalized_type

        config_model = _CONFIG_MODELS_BY_TYPE.get(normalized_type)
        if config_model is None:
            return connection_data

        sanitized_config = self._sanitize_payload_for_model(config, config_model)
        if normalized_type == "api":
            sanitized_config = self._sanitize_api_config(sanitized_config)

        connection_data["config"] = sanitized_config
        return connection_data

    async def create_connection(
        self, connection: ConnectionCreateRequest
    ) -> Connection:
        """Create a new connection document in the data service."""
        self.logger.info(f"Creating connection: {connection.name}")

        now = datetime.datetime.now(datetime.timezone.utc).isoformat()
        connection_data = connection.model_dump(mode="json", exclude_none=True)
        org_id = connection_data.pop("org_id", None)

        # Validate UUID format only when the relational backend is active
        await self._validate_org_id_for_relational(org_id)

        # Inject discriminator for proper hydration later
        connection_data["config"]["type"] = connection_data["type"]

        connection_data["created_at"] = now
        connection_data["updated_at"] = now
        connection_data["error"] = None

        connection_data = self._encrypt_sensitive_fields(connection_data)

        store = await self._store()
        connection_id = await store.create_connection(connection_data, org_id)
        claim = await self.get_connection(connection_id)
        return claim

    async def get_connection(self, doc_id: str) -> Connection:
        """Fetch a specific connection document by ID from the data service."""
        try:
            store = await self._store()
            if store is self.relational_store:
                self._validate_relational_connection_id(doc_id)
            raw_doc = await store.get_connection(doc_id)
            self.logger.info(f"Retrieved connection: {doc_id}")
            properties = raw_doc["properties"]

            valid_fields = set(Connection.model_fields.keys())
            filtered_properties = {
                k: v for k, v in properties.items() if k in valid_fields
            }

            # Inject discriminator
            if "type" in filtered_properties and isinstance(
                filtered_properties.get("config"), dict
            ):
                filtered_properties["config"]["type"] = filtered_properties["type"]

            # Decrypt sensitive fields
            filtered_properties = self._decrypt_sensitive_fields(filtered_properties)
            filtered_properties = self._sanitize_config_for_type(filtered_properties)

            return Connection(id=doc_id, **filtered_properties)

        except httpx.HTTPStatusError as e:
            if e.response.status_code in {404, 422}:
                self.logger.error(f"Connection not found: {doc_id}")
                raise ConnectionNotFoundException(
                    f"Connection {doc_id} not found"
                ) from e

            self.logger.error(f"HTTP error retrieving connection: {e.response.text}")
            raise ConnectionTestException(
                f"Failed to retrieve connection: {e.response.text}"
            ) from e

        except DataServiceUnavailable as e:
            self.logger.error(f"Data service unavailable: {str(e)}")
            raise ConnectionTestException("Connection service unavailable") from e

        except RelationalDataServiceUnavailable as e:
            self.logger.error(f"Relational data service unavailable: {str(e)}")
            raise ConnectionTestException("Connection service unavailable") from e

        except ConnectionNotFoundException:
            raise

        except Exception as e:
            self.logger.exception(f"Unexpected error retrieving connection: {str(e)}")
            raise ConnectionTestException(
                f"Failed to retrieve connection: {str(e)}"
            ) from e

    async def get_all_connections(
        self,
        *,
        page: int = 1,
        page_size: int = 20,
        sort_by: str = "created_at",
        sort_direction: str = "desc",
        size: int = 20,
    ) -> ConnectionListResponse:
        """Fetch all connection documents and return them."""
        try:
            if await self._use_relational_db():
                raw_docs = await self.relational_store.list_connections(
                    page=page,
                    page_size=page_size,
                    sort_by=sort_by,
                    sort_direction=sort_direction,
                )
            else:
                raw_docs = await self.es_store.list_connections(
                    size=size, sort_by=sort_by, sort_direction=sort_direction
                )

            connections = self._hydrate_connection_docs(raw_docs)

            def get_sort_key(conn: Connection):
                val = getattr(conn, sort_by, None)
                if val is None:
                    if sort_by in ("created_at", "updated_at"):
                        return datetime.datetime.min.replace(
                            tzinfo=datetime.timezone.utc
                        )
                    return ""
                return val

            connections.sort(key=get_sort_key, reverse=(sort_direction == "desc"))

            return ConnectionListResponse(connections=connections)

        except Exception as e:
            self.logger.exception(f"Error fetching all connections: {e}", exc_info=True)
            raise ConnectionTestException("Failed to retrieve connections") from e

    def _hydrate_connection_docs(self, raw_docs: list[dict]) -> list[Connection]:
        """Hydrate raw store documents into Connection models.

        Handles both the Elasticsearch (`_source`/`_id`) and relational (flat
        dict with `id`) document shapes, decrypts sensitive fields, and skips
        any document that fails validation rather than failing the whole batch.
        """
        connections: list[Connection] = []
        for doc in raw_docs:
            # Extract the actual document data from _source if present
            if "_source" in doc:
                doc_data = dict(doc["_source"])
                doc_id = doc["_id"]
            else:
                doc_data = dict(doc)
                doc_id = doc.get("_id") or doc.get("id")

            # Skip if no document data
            if not doc_data:
                continue

            if "type" in doc_data and isinstance(doc_data.get("config"), dict):
                doc_data["config"]["type"] = doc_data["type"]

            # Decrypt sensitive fields before hydration
            decrypted_doc = self._decrypt_sensitive_fields(doc_data)
            decrypted_doc = self._sanitize_config_for_type(decrypted_doc)

            # Ensure we have the document ID for the Connection model
            if doc_id:
                decrypted_doc["id"] = doc_id

            try:
                connections.append(Connection(**decrypted_doc))
            except ValidationError as e:
                self.logger.warning(
                    "Skipping connection that failed response validation",
                    connection_id=doc_id,
                    validation_errors=e.errors(),
                )
            except Exception as e:
                self.logger.warning(
                    "Skipping connection that could not be hydrated",
                    connection_id=doc_id,
                    error=str(e),
                )
        return connections

    async def get_connections_by_ids(self, ids: list[str]) -> ConnectionListResponse:
        """Fetch multiple connections by ID from the active store in one query.

        Store-agnostic: reads from relational-data or Elasticsearch depending on
        the same feature flag that governs writes, so callers always see the
        authoritative connections regardless of where they are persisted. IDs
        not found are simply omitted from the response.
        """
        unique_ids = list(dict.fromkeys(ids))
        if not unique_ids:
            return ConnectionListResponse(connections=[])

        try:
            if await self._use_relational_db():
                raw_docs = await self.relational_store.get_connections_by_ids(
                    unique_ids
                )
            else:
                raw_docs = await self.es_store.get_connections_by_ids(unique_ids)

            return ConnectionListResponse(
                connections=self._hydrate_connection_docs(raw_docs)
            )
        except Exception as e:
            self.logger.exception(f"Error fetching connections by IDs: {e}")
            raise ConnectionTestException("Failed to retrieve connections") from e

    async def update_connection(
        self, doc_id: str, connection_update: ConnectionCreateRequest
    ) -> Connection:
        """Update an existing connection document in the data service."""
        self.logger.info(f"Updating connection: {doc_id}")

        update_data = connection_update.model_dump(mode="json", exclude_none=True)
        org_id = update_data.pop("org_id", None)

        # Validate UUID format only when the relational backend is active
        await self._validate_org_id_for_relational(org_id)

        update_data["config"]["type"] = update_data["type"]  # ensure type consistency
        update_data["updated_at"] = datetime.datetime.now(
            datetime.timezone.utc
        ).isoformat()

        # Encrypt sensitive fields before update
        encrypted_data = self._encrypt_sensitive_fields(update_data)

        store = await self._store()
        await store.update_connection(doc_id, encrypted_data, org_id)
        return await self.get_connection(doc_id)

    async def update_connection_last_processed_at(
        self,
        doc_id: str,
        last_processed_at: datetime.datetime,
    ) -> Connection:
        """Update only the connection processing watermark."""
        self.logger.info("Updating connection watermark: %s", doc_id)
        update_data = {
            "last_processed_at": last_processed_at.isoformat(),
            "updated_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        }
        try:
            store = await self._store()
            await store.update_connection(doc_id, update_data)
        except httpx.HTTPStatusError as exc:
            if exc.response.status_code in {404, 422}:
                raise ConnectionNotFoundException(
                    f"Connection {doc_id} not found"
                ) from exc
            raise
        return await self.get_connection(doc_id)

    async def delete_connection(self, doc_id: str) -> None:
        """Delete a connection document by ID from the data service."""
        self.logger.info(f"Deleting connection: {doc_id}")
        try:
            store = await self._store()
            if store is self.relational_store:
                self._validate_relational_connection_id(doc_id)
            await store.delete_connection(doc_id)
            self.logger.info("Connection %s deleted successfully", doc_id)
        except httpx.HTTPStatusError as exc:
            if exc.response.status_code in {404, 422}:
                raise ConnectionNotFoundException(
                    f"Connection {doc_id} not found"
                ) from exc
            raise

    def _encrypt_mapping_values(self, values: dict | None) -> dict | None:
        """Encrypt all values in a string mapping."""
        if not isinstance(values, dict):
            return values
        return {k: self.crypto.encrypt(v) for k, v in values.items()}

    def _decrypt_mapping_values(
        self, values: dict | None, *, label: str
    ) -> dict | None:
        """Decrypt all values in a string mapping."""
        if not isinstance(values, dict):
            return values
        decrypted = {}
        for k, v in values.items():
            if not v:
                continue
            try:
                decrypted[k] = self.crypto.decrypt(v)
            except Exception as e:
                self.logger.warning(f"Failed to decrypt {label} {k}: {e}")
        return decrypted

    def _encrypt_api_config(self, config: dict) -> None:
        """Encrypt sensitive API config fields in-place."""
        if headers := config.get("headers"):
            config["headers"] = self._encrypt_mapping_values(headers)

        if (
            (test := config.get("test"))
            and isinstance(test, dict)
            and (test_headers := test.get("headers"))
        ):
            test["headers"] = self._encrypt_mapping_values(test_headers)

        auth = config.get("auth")
        if not isinstance(auth, dict):
            return

        auth_type = auth.get("type")
        if auth_type == "bearer" and auth.get("token"):
            auth["token"] = self.crypto.encrypt(auth["token"])
        elif auth_type == "basic" and auth.get("password"):
            auth["password"] = self.crypto.encrypt(auth["password"])
        elif auth_type == "api_key" and auth.get("key"):
            auth["key"] = self.crypto.encrypt(auth["key"])
        elif auth_type == "oauth2_client_credentials":
            if auth.get("client_secret"):
                auth["client_secret"] = self.crypto.encrypt(auth["client_secret"])
            if token_headers := auth.get("token_request_headers"):
                auth["token_request_headers"] = self._encrypt_mapping_values(
                    token_headers
                )

    def _decrypt_api_config(self, config: dict) -> None:
        """Decrypt sensitive API config fields in-place."""
        if headers := config.get("headers"):
            config["headers"] = self._decrypt_mapping_values(headers, label="header")

        if (
            (test := config.get("test"))
            and isinstance(test, dict)
            and (test_headers := test.get("headers"))
        ):
            test["headers"] = self._decrypt_mapping_values(
                test_headers, label="test header"
            )

        auth = config.get("auth")
        if not isinstance(auth, dict):
            return

        auth_type = auth.get("type")
        sensitive_fields = {
            "bearer": ("token",),
            "basic": ("password",),
            "api_key": ("key",),
            "oauth2_client_credentials": ("client_secret",),
        }
        for field in sensitive_fields.get(auth_type, ()):
            if auth.get(field):
                try:
                    auth[field] = self.crypto.decrypt(auth[field])
                except Exception as e:
                    self.logger.warning(f"Failed to decrypt auth {field}: {e}")

        if auth_type == "oauth2_client_credentials" and (
            token_headers := auth.get("token_request_headers")
        ):
            auth["token_request_headers"] = self._decrypt_mapping_values(
                token_headers, label="token request header"
            )

    def _encrypt_elasticsearch_config(self, config: dict) -> None:
        """Encrypt sensitive Elasticsearch config fields in-place."""
        if config.get("password"):
            config["password"] = self.crypto.encrypt(config["password"])
        if config.get("api_key"):
            config["api_key"] = self.crypto.encrypt(config["api_key"])

        api_key_pair = config.get("api_key_pair")
        if isinstance(api_key_pair, dict) and api_key_pair.get("api_key"):
            api_key_pair["api_key"] = self.crypto.encrypt(api_key_pair["api_key"])

    def _decrypt_elasticsearch_config(self, config: dict) -> None:
        """Decrypt sensitive Elasticsearch config fields in-place."""
        for field in ("password", "api_key"):
            if config.get(field):
                try:
                    config[field] = self.crypto.decrypt(config[field])
                except Exception as e:
                    self.logger.warning(f"Failed to decrypt Elasticsearch {field}: {e}")

        api_key_pair = config.get("api_key_pair")
        if isinstance(api_key_pair, dict) and api_key_pair.get("api_key"):
            try:
                api_key_pair["api_key"] = self.crypto.decrypt(api_key_pair["api_key"])
            except Exception as e:
                self.logger.warning(
                    f"Failed to decrypt Elasticsearch api_key_pair.api_key: {e}"
                )

    def _encrypt_mongodb_config(self, config: dict) -> None:
        """Encrypt sensitive MongoDB config fields in-place."""
        if config.get("password"):
            config["password"] = self.crypto.encrypt(config["password"])
        if config.get("uri"):
            config["uri"] = self.crypto.encrypt(config["uri"])

    def _decrypt_mongodb_config(self, config: dict) -> None:
        """Decrypt sensitive MongoDB config fields in-place."""
        for field in ("password", "uri"):
            if config.get(field):
                try:
                    config[field] = self.crypto.decrypt(config[field])
                except Exception as e:
                    self.logger.warning(f"Failed to decrypt MongoDB {field}: {e}")

    def _encrypt_sensitive_fields(self, connection_data: dict) -> dict:
        """Encrypt sensitive fields in connection config."""
        config = connection_data.get("config", {})

        if connection_data["type"] == "sql":
            if "password" in config:
                config["password"] = self.crypto.encrypt(config["password"])
        elif connection_data["type"] == "api":
            self._encrypt_api_config(config)
        elif connection_data["type"] == "smb" and "password" in config:
            config["password"] = self.crypto.encrypt(config["password"])
        elif connection_data["type"] == "elasticsearch":
            self._encrypt_elasticsearch_config(config)
        elif connection_data["type"] == "mongodb":
            self._encrypt_mongodb_config(config)

        return connection_data

    def _decrypt_sensitive_fields(self, connection_data: dict) -> dict:
        """Decrypt sensitive fields in connection config."""
        config = connection_data.get("config", {})

        if connection_data.get("type") == "sql":
            password = config.get("password")
            if password:
                try:
                    config["password"] = self.crypto.decrypt(password)
                except Exception as e:
                    self.logger.warning(f"Failed to decrypt password: {e}")

        elif connection_data.get("type") == "api":
            self._decrypt_api_config(config)

        elif connection_data.get("type") == "smb":
            password = config.get("password")
            if password:
                try:
                    config["password"] = self.crypto.decrypt(password)
                except Exception as e:
                    self.logger.warning(f"Failed to decrypt SMB password: {e}")

        elif connection_data.get("type") == "elasticsearch":
            self._decrypt_elasticsearch_config(config)

        elif connection_data.get("type") == "mongodb":
            self._decrypt_mongodb_config(config)

        return connection_data

    def _validate_url(self, url: str) -> str:
        """Validate and sanitize URL to prevent SSRF attacks."""
        try:
            parsed = urlparse(url.strip())

            # Validate scheme
            if parsed.scheme not in ("http", "https"):
                raise SSRFProtectionException(f"Invalid URL scheme: {parsed.scheme}")

            host = parsed.hostname
            if not host:
                raise SSRFProtectionException("Invalid URL: no hostname found")

            if self._resolves_to_private_ip(host):
                raise SSRFProtectionException(f"Host resolves to private IP: {host}")

            # Optional: sanitize path (allow common safe chars)
            sanitized_path = re.sub(r"[^a-zA-Z0-9\-_/.:]", "", parsed.path or "")

            # Rebuild sanitized URL with original scheme, netloc, query (no fragment)
            safe_url = urlunparse(
                (
                    parsed.scheme,
                    parsed.netloc,
                    sanitized_path,
                    "",  # params
                    parsed.query,
                    "",  # fragment
                )
            )

            return safe_url
        except Exception as e:
            raise ConnectionTestException(str(e)) from e

    def _resolves_to_private_ip(self, host: str) -> bool:
        """Resolve hostname to IP and check if it's private/internal."""
        try:
            ip_str = socket.gethostbyname(host)
            ip_obj = ipaddress.ip_address(ip_str)
            return ip_obj.is_private or ip_obj.is_loopback or ip_obj.is_link_local
        except Exception as err:
            raise ConnectionNotFoundException(
                f"Failed to resolve hostname: {host}"
            ) from err

    async def _test_sql_connection(
        self, dialect: str, config: SQLConfig
    ) -> TestConnectionResult:
        """Test SQL database connection with actual validation."""
        start_time = time.monotonic()
        original_timeout = None

        try:
            # Check if dialect is supported
            if dialect not in DIALECT_MAPPING:
                return TestConnectionResult(
                    success=False,
                    message=f"Unsupported database dialect: {dialect}",
                    latency=None,
                    version=None,
                )

            # Prepare config for database service
            service_config = {
                "host": config.host,
                "port": config.port,
                "user": config.user,
                "password": config.password,
                "database": config.database,
            }

            if hasattr(database_service, "timeout"):
                original_timeout = database_service.timeout
                database_service.timeout = 5

            # Use the version query as the connectivity probe — collapses the
            # previous SELECT 1 + separate _get_database_version round-trips
            # into a single SQL call.
            _version_queries: dict[str, str] = {
                "postgres": "SELECT version()",
                "sqlite": "SELECT sqlite_version()",
                "mysql": "SELECT VERSION()",
                "mariadb": "SELECT VERSION()",
                "sql": "SELECT @@VERSION",
                "mssql": "SELECT @@VERSION",
            }
            connectivity_query = _version_queries.get(dialect, "SELECT 1")
            version = None

            try:
                raw_version = await database_service.scalar(
                    dialect, service_config, connectivity_query
                )
                version = str(raw_version) if raw_version else None

            except Exception as conn_error:
                # Handle connection errors using a structured approach
                error_msg = str(conn_error).lower()

                def is_connection_error(msg):
                    connection_errors = [
                        "connection refused",
                        "cannot connect",
                        "network is unreachable",
                        "name or service not known",
                        "no route to host",
                        "getaddrinfo failed",
                        "nodename nor servname provided",
                        "unknown host",
                        "could not translate host name",
                        "server not found",
                        "no such host",
                    ]
                    return any(phrase in msg for phrase in connection_errors)

                def is_authentication_error(msg):
                    auth_errors = [
                        "authentication failed",
                        "password",
                        "access denied",
                        "login failed",
                    ]
                    return any(phrase in msg for phrase in auth_errors)

                def is_timeout_error(msg):
                    return "timeout" in msg or "timed out" in msg

                def is_not_found_error(msg):
                    return "not found" in msg or "does not exist" in msg

                def is_resolution_error(msg):
                    return "resolve" in msg or "name resolution" in msg

                # Create a list of error handlers in priority order
                error_handlers = [
                    (
                        is_connection_error,
                        ConnectionUnavailableException,
                        lambda e: f"Database connection failed: {str(e)}",
                    ),
                    (
                        is_authentication_error,
                        InvalidCredentialsException,
                        lambda e: "Invalid username or password",
                    ),
                    (
                        is_timeout_error,
                        ConnectionUnavailableException,
                        lambda e: "Connection timed out (host/port may be wrong)",
                    ),
                    (
                        is_not_found_error,
                        ConnectionNotFoundException,
                        lambda e: "Database host or database not found",
                    ),
                    (
                        is_resolution_error,
                        ConnectionNotFoundException,
                        lambda e: "Database host not found",
                    ),
                ]

                # Process the error through the handlers
                for handler_check, exception_class, message_func in error_handlers:
                    if handler_check(error_msg):
                        raise exception_class(message_func(conn_error)) from conn_error

                raise

            # Latency covers the connectivity/version probe and claims check.
            latency = round(time.monotonic() - start_time, 3)

            # Now check claims data
            try:
                has_claims = await self._check_claims_data(dialect, service_config)

                # If no claims data found, raise ConnectionTestException to return 400
                if not has_claims:
                    warning_msg = (
                        "No claims data found in the database. Please ensure "
                        "you're connecting to a database with claims information."
                    )
                    self.logger.warning(warning_msg)
                    raise ConnectionTestException(warning_msg)

            except Exception as claims_error:
                # If claims check itself fails, log and raise
                self.logger.warning(f"Claims data check failed: {claims_error}")
                raise ConnectionTestException(
                    "Unable to verify claims data in the database"
                ) from claims_error

            # If we get here, everything is successful
            self.logger.info(
                "SQL connection successful to %s:%s", config.host, config.port
            )
            return TestConnectionResult(
                success=True,
                message="SQL connection successful and claims data verified",
                latency=latency,
                version=version,
            )

        except (
            ConnectionUnavailableException,
            InvalidCredentialsException,
            ConnectionNotFoundException,
            ConnectionTestException,  # Now includes missing claims data case
        ):
            raise
        except Exception as e:
            if "start_time" in locals():
                latency = round(time.monotonic() - start_time, 3)
            else:
                latency = None

            self.logger.exception(f"SQL connection test failed: {e}", exc_info=True)

            error_msg = str(e).lower()

            if "timeout" in error_msg or "timed out" in error_msg:
                raise ConnectionTimeoutException("Query execution timed out") from e
            else:
                raise ConnectionTestException(
                    f"Database connection failed: {str(e)}"
                ) from e
        finally:
            if original_timeout is not None:
                database_service.timeout = original_timeout

    async def _check_claims_data(self, dialect: str, config: dict) -> bool:
        """Check if database contains claims-related tables."""
        try:
            # Specific claims table names to check for
            claims_tables = [
                "trans_detail",
                "service_item_mstr",
                "charges",
                "claims",
                "patient_allergy",
                "patient_medication",
                "HOPI_",
                "order_",
                "claim_charges",
                "claim_requests",
                "claim_payer_adjustments",
                "claim_detail",
                "transactions",
                "patient_encounter",
                "patient_problems",
                "patient_eligibility",
                "PhysExamExtPop_",
            ]

            # Use appropriate query based on dialect
            if dialect == "postgres":
                # For PostgreSQL, we'll check if any of the tables exist
                table_list = ", ".join([f"'{table}'" for table in claims_tables])
                query = f"""
                    SELECT COUNT(*) FROM information_schema.tables 
                    WHERE table_schema = 'public'
                    AND table_name IN ({table_list})
                """
            elif dialect == "sqlite":
                # For SQLite, check the sqlite_master table
                table_list = " OR name = ".join(
                    [f"'{table}'" for table in claims_tables]
                )
                query = f"""
                    SELECT COUNT(*) FROM sqlite_master 
                    WHERE type='table' AND (name = {table_list})
                """
            elif dialect in ["mysql", "mariadb"]:
                # For MySQL/MariaDB
                table_list = ", ".join([f"'{table}'" for table in claims_tables])
                query = f"""
                    SELECT COUNT(*) FROM information_schema.tables 
                    WHERE table_schema = DATABASE()
                    AND table_name IN ({table_list})
                """
            elif dialect in ["sql", "mssql"]:
                # For SQL Server
                table_list = ", ".join([f"'{table}'" for table in claims_tables])
                query = f"""
                    SELECT COUNT(*) FROM information_schema.tables 
                    WHERE table_name IN ({table_list})
                """
            else:
                return False

            result = await database_service.scalar(dialect, config, query)
            return bool(result and result > 0)

        except Exception as e:
            self.logger.warning("Claims data check failed: %s", str(e))
            return True

    async def _get_database_version(self, dialect: str, config: dict) -> str:
        """Get database version using appropriate query for dialect."""
        try:
            if dialect == "postgres":
                return await database_service.scalar(
                    dialect, config, "SELECT version()"
                )
            elif dialect == "sqlite":
                return await database_service.scalar(
                    dialect, config, "SELECT sqlite_version()"
                )
            elif dialect in ["mysql", "mariadb"]:
                return await database_service.scalar(
                    dialect, config, "SELECT VERSION()"
                )
            elif dialect in ["sql", "mssql"]:
                result = await database_service.scalar(
                    dialect, config, "SELECT @@VERSION"
                )
                return result if result else "Microsoft SQL Server"
            else:
                return "Unknown"
        except Exception as e:
            self.logger.error(
                "Database version query failed: %s", str(e), exc_info=True
            )
            raise ConnectionError(f"Version query failed: {str(e)}") from e

    @staticmethod
    def _extract_oauth_error(response: httpx.Response) -> tuple[str, str]:
        """Extract the RFC 6749 error code/description from a token response.

        Returns empty strings when the body is not the standard OAuth2 JSON
        error document, so callers can fall back to status-code-only mapping.
        """
        try:
            body = response.json()
        except ValueError:
            return "", ""
        if not isinstance(body, dict):
            return "", ""
        error = body.get("error")
        description = body.get("error_description")
        return (
            error if isinstance(error, str) else "",
            description if isinstance(description, str) else "",
        )

    async def _acquire_oauth2_token(
        self, auth: OAuth2ClientCredentialsAuthConfig, timeout: float
    ) -> str:
        """Fetch a fresh OAuth2 token for connection validation.

        Uses a raw httpx request (not the shared APIClient) so the form body
        is sent as application/x-www-form-urlencoded, not JSON.
        Token values and client secrets are never included in log output.
        """
        token_url = str(auth.token_url).strip()
        safe_url = self._validate_url(token_url)
        if not safe_url:
            raise ValueError("OAuth2 token URL is required")

        form: dict[str, str] = {"grant_type": "client_credentials"}
        if auth.scopes:
            form["scope"] = " ".join(auth.scopes)
        if auth.audience:
            form["audience"] = auth.audience
        if auth.token_request_fields:
            form.update(auth.token_request_fields)

        headers: dict[str, str] = {
            "Content-Type": "application/x-www-form-urlencoded",
            **(auth.token_request_headers or {}),
        }

        if auth.token_endpoint_auth_method == "client_secret_basic":
            raw = f"{auth.client_id}:{auth.client_secret}".encode()
            headers["Authorization"] = "Basic " + base64.b64encode(raw).decode("ascii")
        elif auth.token_endpoint_auth_method == "client_secret_post":
            form["client_id"] = auth.client_id
            form["client_secret"] = auth.client_secret
        elif auth.token_endpoint_auth_method == "none":
            form["client_id"] = auth.client_id

        try:
            async with httpx.AsyncClient() as client:
                response = await client.post(
                    safe_url,
                    data=form,
                    headers=headers,
                    timeout=timeout,
                )

            response.raise_for_status()
            data = response.json()

            access_token = data.get("access_token")
            if not access_token or not isinstance(access_token, str):
                raise ConnectionTestException(
                    "OAuth2 token response missing access_token"
                )

            token_type = data.get("token_type")
            if token_type and str(token_type).lower() != "bearer":
                raise ConnectionTestException(
                    "OAuth2 token response returned unsupported token_type"
                )

            return access_token

        except httpx.HTTPStatusError as e:
            status = e.response.status_code
            if status in (400, 401):
                # RFC 6749 distinguishes credential failures ("invalid_client",
                # typically 401) from request failures such as "invalid_scope"
                # (400). Surface the server's error code when present so scope
                # or grant problems do not masquerade as credential problems;
                # without a parseable error code, fall back to the historical
                # credentials mapping.
                oauth_error, oauth_description = self._extract_oauth_error(e.response)
                if oauth_error and oauth_error != "invalid_client":
                    detail = f" - {oauth_description}" if oauth_description else ""
                    raise ConnectionTestException(
                        f"OAuth2 token request rejected ({oauth_error}){detail}"
                    ) from None
                raise InvalidCredentialsException(
                    "Invalid OAuth2 client credentials"
                ) from None
            elif status == 403:
                raise InvalidCredentialsException(
                    "OAuth2 token request forbidden - check client permissions"
                ) from None
            elif status == 404:
                raise ConnectionNotFoundException(
                    "OAuth2 token endpoint not found"
                ) from None
            else:
                raise ConnectionTestException(
                    f"OAuth2 token request failed with status {status}"
                ) from None
        except httpx.TimeoutException:
            raise ConnectionTimeoutException("OAuth2 token request timed out") from None
        except httpx.RequestError:
            raise ConnectionUnavailableException(
                "OAuth2 token endpoint connection failed"
            ) from None
        except ValueError:
            raise ConnectionTestException("OAuth2 token response was invalid") from None

    async def _test_api_connection(self, config: APIConfig) -> TestConnectionResult:
        """Test API connection with actual validation."""
        start_time = time.monotonic()
        client = None
        access_token = None
        try:
            if config.auth.type == "oauth2_client_credentials":
                timeout = config.test.timeout_seconds if config.test else 10.0
                access_token = await self._acquire_oauth2_token(config.auth, timeout)
                if not config.test:
                    latency = round(time.monotonic() - start_time, 3)
                    return TestConnectionResult(
                        success=True,
                        message="OAuth2 token acquisition successful",
                        latency=latency,
                        version=None,
                    )

            url = str(config.url).strip()
            safe_url = self._validate_url(url)
            if not safe_url:
                raise ValueError("API URL is required")

            from urllib.parse import urlparse

            parsed_url = urlparse(safe_url)
            base_url = f"{parsed_url.scheme}://{parsed_url.netloc}"
            test_config = config.test
            endpoint = parsed_url.path or "/"
            params = None
            data = None
            timeout = 10.0
            method = "GET"
            expected_statuses = None
            headers = dict(config.headers or {})

            if test_config is not None:
                base_path = parsed_url.path.rstrip("/")
                test_path = test_config.path.lstrip("/")
                if test_path:
                    endpoint = f"{base_path}/{test_path}" if base_path else test_path
                else:
                    endpoint = base_path or "/"
                method = test_config.method
                params = dict(test_config.query or {})
                headers.update(test_config.headers or {})
                data = test_config.body
                timeout = test_config.timeout_seconds
                expected_statuses = set(test_config.expected_statuses)
            elif parsed_url.query:
                endpoint += f"?{parsed_url.query}"

            params = self._apply_api_auth(config, headers, params)

            if access_token:
                headers["Authorization"] = f"Bearer {access_token}"

            client = APIClient(base_url=base_url)
            response = await client._request(
                method,
                endpoint,
                params=params,
                headers=headers,
                data=data,
                timeout=timeout,
                raise_for_status=False,
            )

            if expected_statuses is None:
                failed_status = response.status_code >= 400
            else:
                failed_status = response.status_code not in expected_statuses

            if failed_status:
                raise httpx.HTTPStatusError(
                    f"HTTP error {response.status_code}",
                    request=response.request,
                    response=response,
                )

            if test_config and test_config.assertions:
                self._assert_api_response(response, test_config.assertions)

            latency = round(time.monotonic() - start_time, 3)

            return TestConnectionResult(
                success=True,
                message=f"API responded with status {response.status_code}",
                latency=latency,
                version=None,
            )

        except Exception as e:
            if "start_time" in locals():
                latency = round(time.monotonic() - start_time, 3)
            else:
                latency = None

            error_message = self._extract_error_message(e)
            self.logger.error(
                "API connection test failed: %s", error_message, exc_info=True
            )

            if isinstance(e, httpx.HTTPStatusError):
                status_code = e.response.status_code
                if status_code == 401:
                    raise InvalidCredentialsException("Invalid API credentials") from e
                elif status_code == 403:
                    raise InvalidCredentialsException(
                        "Forbidden - check permissions"
                    ) from e
                elif status_code == 404:
                    raise ConnectionNotFoundException("Endpoint not found") from e
                else:
                    raise ConnectionTestException(f"HTTP error {status_code}") from e

            # Re-raise domain exceptions already mapped (e.g. from token fetch)
            if isinstance(
                e,
                (
                    InvalidCredentialsException,
                    ConnectionNotFoundException,
                    ConnectionTimeoutException,
                    ConnectionUnavailableException,
                    ConnectionTestException,
                    SSRFProtectionException,
                    ValueError,
                ),
            ):
                raise

            error_str = str(e).lower()
            if "connection" in error_str and "failed" in error_str:
                if "name or service not known" in error_str:
                    raise ConnectionNotFoundException("Host not found") from e
                raise ConnectionUnavailableException("Connection failed") from e
            elif "timeout" in error_str:
                raise ConnectionTimeoutException("Connection timed out") from e
            else:
                raise ConnectionTestException(str(e)) from e
        finally:
            if client:
                await client.close()

    def _apply_api_auth(
        self,
        config: APIConfig,
        headers: dict[str, str],
        params: dict | None,
    ) -> dict | None:
        """Apply configured non-OAuth API auth to request headers or query params."""
        auth = config.auth
        if auth.type == "none":
            return params
        if auth.type == "bearer":
            headers["Authorization"] = f"Bearer {auth.token}"
            return params
        if auth.type == "basic":
            token = base64.b64encode(
                f"{auth.username}:{auth.password}".encode()
            ).decode("ascii")
            headers["Authorization"] = f"Basic {token}"
            return params
        if auth.type == "api_key":
            if auth.placement == "header":
                headers[auth.name] = auth.key
                return params
            query_params = dict(params or {})
            query_params[auth.name] = auth.key
            return query_params
        return params

    @staticmethod
    def _json_path_value(payload: object, path: str):
        """Return a value from a dotted JSON path."""
        current = payload
        for part in path.split("."):
            if isinstance(current, dict) and part in current:
                current = current[part]
                continue
            if isinstance(current, list) and part.isdigit():
                index = int(part)
                if index < len(current):
                    current = current[index]
                    continue
            return None, False
        return current, True

    def _assert_api_response(self, response, assertions) -> None:
        """Validate configured assertions against a JSON response body."""
        try:
            payload = response.json()
        except Exception as exc:
            raise ConnectionTestException(
                "API response assertions require a JSON response"
            ) from exc

        for assertion in assertions:
            value, exists = self._json_path_value(payload, assertion.path)
            if assertion.operator == "exists" and not exists:
                raise ConnectionTestException(
                    f"API response assertion failed: {assertion.path} does not exist"
                )
            if assertion.operator == "equals" and (
                not exists or value != assertion.value
            ):
                raise ConnectionTestException(
                    f"API response assertion failed: {assertion.path} did not match"
                )
            if assertion.operator == "not_empty" and (
                not exists or value in (None, "", [], {})
            ):
                raise ConnectionTestException(
                    f"API response assertion failed: {assertion.path} is empty"
                )

    def _validate_bearer_token(self, headers: dict):
        """Validate Bearer token format and presence."""
        auth_header = headers.get("Authorization", "")
        if not auth_header.startswith("Bearer "):
            raise InvalidCredentialsException(
                "Missing 'Bearer' prefix in Authorization header"
            )

        token = auth_header.split("Bearer ", 1)[1].strip()
        if not token:
            raise InvalidCredentialsException("Bearer token is empty")

    def _validate_basic_auth(self, headers: dict):
        """Validate Basic Auth format and presence."""
        auth_header = headers.get("Authorization", "")
        if not auth_header.startswith("Basic "):
            raise InvalidCredentialsException(
                "Missing 'Basic' prefix in Authorization header"
            )

        token = auth_header.split("Basic ", 1)[1].strip()
        if not token:
            raise InvalidCredentialsException("Basic auth credentials are empty")

    def _extract_error_message(self, exception: Exception) -> str:
        """Extract meaningful error message from exception."""
        # Handle HTTPStatusError from common client
        if (
            isinstance(exception, httpx.HTTPStatusError)
            and hasattr(exception, "response")
            and exception.response is not None
        ):
            try:
                error_data = exception.response.json()
                return error_data.get("error", exception.response.text[:100])
            except Exception:
                return (
                    exception.response.text[:100]
                    or f"HTTP error {exception.response.status_code}"
                )

        # Handle wrapped exceptions from common client
        if hasattr(exception, "__cause__") and exception.__cause__ is not None:
            cause = exception.__cause__
            cause_str = str(cause).lower()

            if "connection" in cause_str and "failed" in cause_str:
                return "Connection failed - server not available or DNS failed"
            elif "timeout" in cause_str:
                return "Connection timed out - server not responding"
            elif "name or service not known" in cause_str:
                return "Host not found - DNS resolution failed"

        # Fallback to original message
        if hasattr(exception, "message"):
            return str(exception.message)
        if exception.args:
            return str(exception.args[0])
        return f"{type(exception).__name__} occurred"

    def _extract_httpx_error(self, exception: httpx.RequestError) -> str:
        """Extract detailed message from HTTPX exceptions."""
        if isinstance(exception, httpx.ConnectError):
            return "Connection failed - server not available or DNS failed"
        elif isinstance(exception, httpx.TimeoutException):
            return "Connection timed out - server not responding"
        elif isinstance(exception, httpx.ProtocolError):
            return "Protocol error - invalid HTTP response"
        elif isinstance(exception, httpx.HTTPStatusError):
            return f"HTTP error {exception.response.status_code}"

        if hasattr(exception, "response") and exception.response is not None:
            try:
                error_data = exception.response.json()
                return error_data.get("error", exception.response.text[:100])
            except Exception:
                return exception.response.text[:100] or "Unknown HTTP error"

        if hasattr(exception, "__cause__") and isinstance(exception.__cause__, OSError):
            os_error = exception.__cause__
            if os_error.errno == 8:
                return "DNS resolution failed - hostname not found"
            elif os_error.errno == 111:
                return "Connection refused - server not available"
            elif os_error.errno == 101:
                return "Network unreachable"
            elif os_error.errno == 110:
                return "Connection timed out"

        return str(exception) or "Unknown network error"

    def _smb_connect_sync(self, config: SMBConfig) -> str:
        """Probe an SMB file share connection synchronously (thread-pool executor).

        Performs three ordered steps so each failure class maps cleanly to the
        right exception before bubbling up to ``_test_smb_connection``:

        1. SSRF guard — reject hosts that resolve to private/internal IPs.
        2. TCP connect (host:port) — catches network / DNS errors.
        3. SMB session (NTLM / Kerberos negotiation) — catches auth errors.
        4. Tree-connect to the named share — catches missing-share errors.

        Returns a human-readable negotiated-dialect string on success,
        e.g. ``"SMB 3.1.1"``.

        Note: ``require_encryption=False`` relies on transport-layer encryption
        (TLS 1.2+ for Azure Files).  Enable SMB encryption at the application
        layer if the share does not enforce it at the server side.
        """
        # Lazy import keeps smbprotocol optional for services that don't use SMB
        # and makes the module loadable in environments where it isn't installed.
        from smbprotocol.connection import Connection as SMBConn
        from smbprotocol.session import Session
        from smbprotocol.tree import TreeConnect

        # ── SSRF guard ────────────────────────────────────────────────────────
        if self._resolves_to_private_ip(config.host):
            raise SSRFProtectionException(
                f"SMB host resolves to a private/internal address: {config.host}"
            )

        # Build NTLM-compatible username; prepend domain when supplied.
        effective_username = (
            f"{config.domain}\\{config.user}" if config.domain else config.user
        )
        unc = f"\\\\{config.host}\\{config.share}"

        smb_conn: SMBConn | None = None
        session: Session | None = None
        tree: TreeConnect | None = None

        try:
            # ── Step 1: TCP connect ───────────────────────────────────────────
            smb_conn = SMBConn(uuid.uuid4(), config.host, config.port)
            smb_conn.connect(timeout=_SMB_CONNECT_TIMEOUT)

            # ── Step 2: SMB session / authentication ──────────────────────────
            session = Session(
                smb_conn,
                effective_username,
                config.password,
                require_encryption=False,
            )
            session.connect()

            # ── Step 3: Tree-connect to the share ─────────────────────────────
            tree = TreeConnect(session, unc)
            tree.connect()

            dialect_str = _SMB_DIALECTS.get(
                smb_conn.dialect, f"0x{smb_conn.dialect:04X}"
            )
            self.logger.info(
                "SMB connection established: host=%s share=%s dialect=%s",
                config.host,
                config.share,
                dialect_str,
            )
            return f"SMB {dialect_str}"

        except SSRFProtectionException:
            raise

        except (socket.gaierror, socket.herror) as exc:
            raise ConnectionNotFoundException(
                f"SMB host not resolved: {config.host}"
            ) from exc

        except ConnectionRefusedError as exc:
            raise ConnectionUnavailableException(
                f"SMB port {config.port} refused on {config.host}"
            ) from exc

        except TimeoutError as exc:
            raise ConnectionTimeoutException("SMB connection timed out") from exc

        except OSError as exc:
            low = str(exc).lower()
            if "timed out" in low or "timeout" in low:
                raise ConnectionTimeoutException("SMB connection timed out") from exc
            if "network is unreachable" in low or "no route to host" in low:
                raise ConnectionUnavailableException(
                    f"SMB host unreachable: {config.host}"
                ) from exc
            raise ConnectionUnavailableException(f"SMB network error: {exc}") from exc

        except Exception as exc:
            low = str(exc).lower()

            if any(phrase in low for phrase in _SMB_AUTH_ERROR_PHRASES):
                raise InvalidCredentialsException(
                    "Invalid SMB credentials — check username, password, and domain"
                ) from exc

            if any(phrase in low for phrase in _SMB_SHARE_ERROR_PHRASES):
                raise ConnectionNotFoundException(
                    f"SMB share '{config.share}' not found on {config.host}"
                ) from exc

            raise ConnectionTestException(f"SMB connection failed: {exc}") from exc

        finally:
            for resource in (tree, session, smb_conn):
                if resource is not None:
                    with contextlib.suppress(Exception):
                        resource.disconnect()

    async def _test_smb_connection(self, config: SMBConfig) -> TestConnectionResult:
        """Test an SMB connection configuration with actual validation.

        Runs the blocking ``_smb_connect_sync`` in the default thread-pool
        executor so the event loop is never blocked.
        """
        start_time = time.monotonic()
        try:
            loop = asyncio.get_running_loop()
            version = await loop.run_in_executor(None, self._smb_connect_sync, config)
            latency = round(time.monotonic() - start_time, 3)
            self.logger.info(
                "SMB connection successful: host=%s share=%s latency=%.3fs",
                config.host,
                config.share,
                latency,
            )
            return TestConnectionResult(
                success=True,
                message=(
                    f"SMB connection successful to //{config.host}/{config.share}"
                ),
                latency=latency,
                version=version,
            )
        except (
            InvalidCredentialsException,
            ConnectionNotFoundException,
            ConnectionTimeoutException,
            ConnectionUnavailableException,
            SSRFProtectionException,
        ):
            raise
        except Exception as exc:
            self.logger.exception("SMB connection test failed: %s", exc)
            raise ConnectionTestException(f"SMB connection test failed: {exc}") from exc

    async def test_connection(
        self, connection: ConnectionCreateRequest
    ) -> TestConnectionResult:
        """Test a connection configuration with actual validation."""
        try:
            connection_info = f"{connection.type} connection '{connection.name}'"
            self.logger.info("Testing %s", connection_info)
            if connection.type == "api":
                return await self._test_api_connection(connection.config)
            elif connection.type == "smb":
                return await self._test_smb_connection(connection.config)
            elif connection.type == "sql":
                return await self._test_sql_connection(
                    connection.type, connection.config
                )
            raise ConnectionTestException(
                f"Connection testing is not supported for type '{connection.type}'"
            )
        except (
            InvalidCredentialsException,
            ConnectionNotFoundException,
            ConnectionTimeoutException,
            ConnectionUnavailableException,
        ) as e:
            # Expected validation failures - log as warning
            self.logger.warning(f"Connection test failed: {str(e)}")
            raise
        except Exception as e:
            # Unexpected system errors - log as error
            self.logger.error(f"Connection test failed: {str(e)}", exc_info=True)
            raise

    async def remove_connection_error(self, connection_id: str):
        """Remove error field using partial update and client-side handling."""
        try:
            await self.get_connection(connection_id)
            store = await self._store()
            await store.update_connection_error(
                connection_id, None, now_utc_iso()
            )
            self.logger.info(f"Set error field to null for connection {connection_id}")
        except ConnectionNotFoundException:
            pass
        except Exception as e:
            self.logger.error(f"Failed to clear connection error: {str(e)}")

    async def add_connection_error(self, connection_id: str, error_details: str):
        """Add error details to the connection document only if it exists."""
        try:
            await self.get_connection(connection_id)
            store = await self._store()
            await store.update_connection_error(
                connection_id, error_details, now_utc_iso()
            )
            self.logger.info(f"Added error details to connection {connection_id}")
        except ConnectionNotFoundException:
            pass
        except Exception as e:
            self.logger.error(f"Failed to add connection error: {str(e)}")

    async def update_organization_health(self, org_id: str, is_healthy: bool):
        """Update organization status in Elasticsearch only if it exists."""
        health_status = "healthy" if is_healthy else "error"
        try:
            # First verify the organization exists
            await self.get_organization(org_id)

            # Update status
            store = await self._store()
            await store.update_organization_status(org_id, health_status)
            self.logger.info(f"Updated status for org {org_id} to {health_status}")
        except Exception as e:
            self.logger.error(f"Failed to update organization status: {str(e)}")

    async def get_organization(self, org_id: str):
        """Get organization document to verify existence."""
        try:
            store = await self._store()
            org_doc = await store.get_organization(org_id)
            return org_doc
        except httpx.HTTPStatusError as e:
            if e.response.status_code == 404:
                self.logger.warning(f"Organization not found: {org_id}")
                raise ConnectionNotFoundException(
                    f"Organization {org_id} not found"
                ) from e
            raise
        except Exception as e:
            self.logger.error(f"Error retrieving organization: {str(e)}")
            raise ConnectionTestException("Failed to retrieve organization") from e

    async def test_connection_by_id(
        self, org_id: str, connection_id: str
    ) -> TestConnectionResult:
        """Test connection by ID and update organization status."""
        try:
            # Fetch org and connection in parallel — neither depends on the other.
            _, connection = await asyncio.gather(
                self.get_organization(org_id),
                self.get_connection(connection_id),
            )

            connection_request = ConnectionCreateRequest(
                name=connection.name,
                type=connection.type,
                frequency=connection.frequency,
                time=connection.time,
                config=connection.config.model_dump(),
            )
            test_result = await self.test_connection(connection_request)

            # Fire the two ES writes in parallel — neither depends on the other.
            await asyncio.gather(
                self.remove_connection_error(connection_id),
                self.update_organization_health(org_id, True),
            )
            return test_result

        except InvalidCredentialsException:
            error_detail = "Invalid credentials"
            await self.add_connection_error(connection_id, error_detail)
            await self.update_organization_health(org_id, False)
            raise
        except ConnectionNotFoundException:
            error_detail = "Connection not found"
            # Don't add error to non-existent connection
            await self.update_organization_health(org_id, False)
            raise
        except ConnectionTimeoutException:
            error_detail = "Connection timed out"
            await self.add_connection_error(connection_id, error_detail)
            await self.update_organization_health(org_id, False)
            raise
        except ConnectionUnavailableException:
            error_detail = "Connection unavailable (host/port may be wrong)"
            await self.add_connection_error(connection_id, error_detail)
            await self.update_organization_health(org_id, False)
            raise
        except (ConnectionTestException, ValidationError):
            error_detail = "Connection test failed"
            await self.add_connection_error(connection_id, error_detail)
            await self.update_organization_health(org_id, False)
            raise
        except Exception as e:
            error_detail = "Internal server error"
            self.logger.exception("Unexpected connection test error")
            await self.add_connection_error(connection_id, error_detail)
            await self.update_organization_health(org_id, False)
            raise ConnectionTestException(error_detail) from e

    async def get_connection_settings(self):
        """Fetch all connection configuration settings."""
        try:
            if await self._use_relational_db():
                return await self.relational_store.list_connection_settings(100)

            return await self.es_store.list_connection_settings(
                self.configuration_index_name, 100
            )
        except Exception as e:
            self.logger.exception(
                f"Error fetching connection settings: {e}", exc_info=True
            )
            raise
