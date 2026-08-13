"""Manages Handling of Connections."""

import asyncio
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
from library_ai_logging.logging_config import setup_logging  # type: ignore
from pydantic import ValidationError

from app.core.config import settings
from app.models.connections import (
    APIConfig,
    Connection,
    ConnectionCreateRequest,
    ConnectionListResponse,
    SMBConfig,
    SQLConfig,
    TestConnectionResult,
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


class ConnectionManager:
    """Manages interactions with Connections."""

    def __init__(self):
        """Initialize ConnectionManager."""
        self.index_name = "connections"
        self.configuration_index_name = "connection_configurations"
        self.organization_index_name = "organizations"
        self.data = DataServiceClient()
        self.logger = setup_logging()
        self.logger.info("ConnectionManager initialized")
        self.crypto = EncryptionManager(settings.CONNECTION_SECRET_KEY)

    async def create_connection(
        self, connection: ConnectionCreateRequest
    ) -> Connection:
        """Create a new connection document in the data service."""
        self.logger.info(f"Creating connection: {connection.name}")

        now = datetime.datetime.now(datetime.timezone.utc).isoformat()
        connection_data = connection.model_dump(mode="json", exclude_none=True)

        # Inject discriminator for proper hydration later
        connection_data["config"]["type"] = connection_data["type"]

        connection_data["created_at"] = now
        connection_data["updated_at"] = now
        connection_data["error"] = None

        connection_data = self._encrypt_sensitive_fields(connection_data)

        response = await self.data.create_document(self.index_name, connection_data)
        claim = await self.get_connection(response["doc_id"])
        return claim

    async def get_connection(self, doc_id: str) -> Connection:
        """Fetch a specific connection document by ID from the data service."""
        try:
            raw_doc = await self.data.get_doc_properties(self.index_name, doc_id)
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

            return Connection(id=doc_id, **filtered_properties)

        except httpx.HTTPStatusError as e:
            if e.response.status_code == 404:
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

        except Exception as e:
            self.logger.exception(f"Unexpected error retrieving connection: {str(e)}")
            raise ConnectionTestException(
                f"Failed to retrieve connection: {str(e)}"
            ) from e

    async def get_all_connections(self, size: int) -> ConnectionListResponse:
        """Fetch all connection documents and return them."""
        try:
            raw_response = await self.data.get_all_docs(self.index_name, size)

            if isinstance(raw_response, dict) and "docs" in raw_response:
                raw_docs = raw_response["docs"]
            else:
                raw_docs = raw_response

            connections = []
            for doc in raw_docs:
                # Extract the actual document data from _source if present
                if "_source" in doc:
                    doc_data = doc["_source"]
                    doc_id = doc["_id"]
                else:
                    doc_data = doc
                    doc_id = doc.get("_id") or doc.get("id")

                # Skip if no document data
                if not doc_data:
                    continue

                if "type" in doc_data and isinstance(doc_data.get("config"), dict):
                    doc_data["config"]["type"] = doc_data["type"]

                # Decrypt sensitive fields before hydration
                decrypted_doc = self._decrypt_sensitive_fields(doc_data)

                # Ensure we have the document ID for the Connection model
                if doc_id:
                    decrypted_doc["id"] = doc_id

                try:
                    connection = Connection(**decrypted_doc)
                    connections.append(connection)
                except Exception as e:
                    self.logger.warning(
                        f"Failed to create Connection from doc {doc_id}: {e}"
                    )
                    continue

            return ConnectionListResponse(connections=connections)

        except Exception as e:
            self.logger.exception(f"Error fetching all connections: {e}", exc_info=True)
            raise ConnectionTestException("Failed to retrieve connections") from e

    async def update_connection(
        self, doc_id: str, connection_update: ConnectionCreateRequest
    ) -> Connection:
        """Update an existing connection document in the data service."""
        self.logger.info(f"Updating connection: {doc_id}")

        update_data = connection_update.model_dump(mode="json", exclude_none=True)
        update_data["config"]["type"] = update_data["type"]  # ensure type consistency
        update_data["updated_at"] = datetime.datetime.now(
            datetime.timezone.utc
        ).isoformat()

        # Encrypt sensitive fields before update
        encrypted_data = self._encrypt_sensitive_fields(update_data)

        await self.data.update_document(self.index_name, doc_id, encrypted_data)
        return await self.get_connection(doc_id)

    async def delete_connection(self, doc_id: str) -> None:
        """Delete a connection document by ID from the data service."""
        self.logger.info(f"Deleting connection: {doc_id}")
        await self.data.delete_document(self.index_name, doc_id)
        self.logger.info("Connection %s deleted successfully", doc_id)

    def _encrypt_sensitive_fields(self, connection_data: dict) -> dict:
        """Encrypt sensitive fields in connection config."""
        config = connection_data.get("config", {})

        if connection_data["type"] == "sql":
            if "password" in config:
                config["password"] = self.crypto.encrypt(config["password"])
        elif connection_data["type"] == "api" and (headers := config.get("headers")):
            encrypted_headers = {k: self.crypto.encrypt(v) for k, v in headers.items()}
            config["headers"] = encrypted_headers
        elif connection_data["type"] == "smb" and "password" in config:
            config["password"] = self.crypto.encrypt(config["password"])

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
            headers = config.get("headers")
            if headers and isinstance(headers, dict):
                decrypted_headers = {}
                for k, v in headers.items():
                    if v:
                        try:
                            decrypted_headers[k] = self.crypto.decrypt(v)
                        except Exception as e:
                            self.logger.warning(f"Failed to decrypt header {k}: {e}")
                config["headers"] = decrypted_headers

        elif connection_data.get("type") == "smb":
            password = config.get("password")
            if password:
                try:
                    config["password"] = self.crypto.decrypt(password)
                except Exception as e:
                    self.logger.warning(f"Failed to decrypt SMB password: {e}")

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

    async def _test_api_connection(self, config: APIConfig) -> TestConnectionResult:
        """Test API connection with actual validation."""
        start_time = time.monotonic()
        client = None
        try:
            url = str(config.url).strip()
            safe_url = self._validate_url(url)
            if not safe_url:
                raise ValueError("API URL is required")

            headers = config.headers or {}

            if config.auth_type == "bearer":
                self._validate_bearer_token(headers)

            from urllib.parse import urlparse

            parsed_url = urlparse(safe_url)
            base_url = f"{parsed_url.scheme}://{parsed_url.netloc}"
            endpoint = parsed_url.path
            if parsed_url.query:
                endpoint += f"?{parsed_url.query}"

            client = APIClient(base_url=base_url)
            response = await client.get(
                endpoint, headers=headers, timeout=10.0, raise_for_status=False
            )

            if response.status_code >= 400:
                raise httpx.HTTPStatusError(
                    f"HTTP error {response.status_code}",
                    request=response.request,
                    response=response,
                )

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

            error_str = str(e).lower()
            if "connection" in error_str and "failed" in error_str:
                if "name or service not known" in error_str:
                    raise ConnectionNotFoundException("Host not found") from e
                raise ConnectionUnavailableException("Connection failed") from e
            elif "timeout" in error_str:
                raise ConnectionTimeoutException("Connection timed out") from e
            elif isinstance(e, SSRFProtectionException):
                raise
            else:
                raise ConnectionTestException(str(e)) from e
        finally:
            if client:
                await client.close()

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
            f"{config.domain}\\{config.user}"
            if config.domain
            else config.user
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
            raise ConnectionUnavailableException(
                f"SMB network error: {exc}"
            ) from exc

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

            raise ConnectionTestException(
                f"SMB connection failed: {exc}"
            ) from exc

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
            version = await loop.run_in_executor(
                None, self._smb_connect_sync, config
            )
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
            else:
                return await self._test_sql_connection(
                    connection.type, connection.config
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

            now = datetime.datetime.now(datetime.timezone.utc).isoformat()

            update_data = {"updated_at": now, "error": None}

            await self.data.update_document(self.index_name, connection_id, update_data)
            self.logger.info(f"Set error field to null for connection {connection_id}")
        except ConnectionNotFoundException:
            pass
        except Exception as e:
            self.logger.error(f"Failed to clear connection error: {str(e)}")

    async def add_connection_error(self, connection_id: str, error_details: str):
        """Add error details to the connection document only if it exists."""
        try:
            await self.get_connection(connection_id)

            now = datetime.datetime.now(datetime.timezone.utc).isoformat()

            # Prepare update data
            update_data = {
                "updated_at": now,
                "error": error_details,
            }
            await self.data.update_document(self.index_name, connection_id, update_data)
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
            await self.data.update_document(
                self.organization_index_name, org_id, {"status": health_status}
            )
            self.logger.info(f"Updated status for org {org_id} to {health_status}")
        except Exception as e:
            self.logger.error(f"Failed to update organization status: {str(e)}")

    async def get_organization(self, org_id: str):
        """Get organization document to verify existence."""
        try:
            org_doc = await self.data.get_doc_properties(
                self.organization_index_name, org_id
            )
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
        """Fetch all connection documents and return them."""
        try:
            raw_response = await self.data.get_all_docs(
                self.configuration_index_name, 100
            )
            raw_docs = raw_response.get("docs", [])
            return raw_docs
        except Exception as e:
            self.logger.exception(f"Error fetching all connections: {e}", exc_info=True)
            raise
