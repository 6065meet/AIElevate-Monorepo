# app/services/elastic_connection_manager.py
"""Manages Elasticsearch client lifecycle, readiness, and AKV persistence for ES."""

import asyncio
import contextlib
import hashlib
import os
import tempfile
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from elastic_transport import ConnectionError as ESConnectionError
from elastic_transport import ConnectionTimeout as ESConnectionTimeout
from elastic_transport import TlsError as ESTlsError
from elastic_transport import TransportError as ESTransportError
from elasticsearch import ApiError, AsyncElasticsearch
from library_ai_logging.logging_config import setup_logging
from library_ai_redis_client.keys import KeyBuilder
from redis.exceptions import RedisError

from app.core.bootstrap_state import (
    mark_elastic_ready,
    set_elastic_status_complete,
    set_elastic_status_error,
    set_elastic_status_in_progress,
)
from app.core.config import settings
from app.models.elastic_connection import (
    ElasticConfig,
    ElasticConfigRecord,
    ElasticConfigResponse,
)
from app.runtime.redis_runtime import get_cache, get_key_builder
from app.services.akv_service import AKVService, LoadedSecret

logger = setup_logging()


@dataclass(frozen=True)
class ElasticSecretNames:
    """Names of the individual AKV secrets used for ES connection."""

    url: str = "es-url"
    user: str = "es-user"
    password: str = "es-password"
    http_ca: str = "es-http-ca"
    admin_email: str = "es-admin-email"


class ElasticConnectionManager:
    """Owns ES client lifecycle + AKV persistence (per-secret)."""

    def __init__(
        self,
        *,
        akv: Any | None = None,
        akv_vault_name: str | None = None,
        secret_names: ElasticSecretNames | None = None,
    ) -> None:
        """Initialize the manager with optional AKV service and secret names."""
        self._client: AsyncElasticsearch | None = None
        self._ready = asyncio.Event()
        self._lock = asyncio.Lock()
        self._config: ElasticConfig | None = None

        self._akv_instance: Any | None = akv
        self._akv_vault_name = akv_vault_name or settings.AKV_VAULT_NAME
        self._secrets = secret_names or ElasticSecretNames()

        # Private directory for materialized PEM files and the ONLY approved root
        self._cert_dir = Path(tempfile.gettempdir()) / "service-ai-data" / "certs"
        self._cert_dir.mkdir(parents=True, exist_ok=True)
        self._pem_cache: dict[str, str] = {}  # sha256 -> file path

    @property
    def _akv(self) -> Any:
        """Return the configured secret provider, creating Azure AKV lazily."""
        if self._akv_instance is None:
            self._akv_instance = AKVService(vault_name=self._akv_vault_name)
        return self._akv_instance

    @_akv.setter
    def _akv(self, akv: Any) -> None:
        self._akv_instance = akv

    @property
    def configured_akv_service(self) -> Any | None:
        """Return the currently configured secret provider without lazy creation."""
        return self._akv_instance

    def configure_akv_service(self, akv: Any) -> None:
        """Replace the secret provider used for ES connection persistence.

        This keeps the existing singleton lifecycle intact while allowing the
        runtime container to select Azure, local, or stubbed secret providers.
        """
        self._akv = akv

    # --------- readiness

    def is_ready(self) -> bool:
        """Return true if an ES client is configured and passed its initial ping."""
        return self._ready.is_set()

    async def wait_ready(self) -> None:
        """Wait until an ES client is configured and passed its initial ping test."""
        await self._ready.wait()

    @property
    def client(self) -> AsyncElasticsearch:
        """Return the current ES client, or raise if not ready."""
        if self._client is None:
            raise RuntimeError("Elasticsearch client not configured")
        return self._client

    @property
    def config(self) -> ElasticConfig | None:
        """Return the current ES config, or None if not configured."""
        return self._config

    # --------- cert helpers

    @staticmethod
    def _looks_like_pem(text: str) -> bool:
        """Return True if text looks like a PEM block."""
        return (
            "-----BEGIN CERTIFICATE-----" in text
            and "-----END CERTIFICATE-----" in text
        )

    @staticmethod
    def _unescape_newlines(text: str) -> str:
        r"""Convert escaped '\\n' sequences to actual newlines, if present."""
        if "\\n" in text and "\n" not in text:
            return text.replace("\\n", "\n")
        return text

    def _materialize_ca_certs(self, ca_certs: str | None) -> str | None:
        r"""Materialize CA certs to a file if needed, return path or None.

        Accepts:
        - A filesystem path (absolute/relative/with '~'):
            • Absolute paths must reside under self._cert_dir (approved root) after
              normalization/expansion/resolution; otherwise rejected.
            • Relative paths are interpreted relative to self._cert_dir.
        - PEM content (possibly with escaped '\n') -> written to a stable hashed file
          under self._cert_dir.
        - Falsy/empty -> None

        Security hardening:
        - 'file://' URIs are **not supported** and will be ignored
        - Very large non-PEM inputs are rejected
        - Materialized files are written atomically with 0600 perms in a private dir
        """
        if not ca_certs:
            return None

        # Explicitly reject file:// to avoid URI-based path tricks.
        if ca_certs.startswith("file://"):
            logger.warning("Ignoring 'file://' URI for ca_certs for security.")
            return None

        # Cap absurd inputs unless they are actual PEMs.
        MAX_CHARS = 1_000_000  # ~1MB text should be more than enough for PEM chains
        if len(ca_certs) > MAX_CHARS and "-----BEGIN CERTIFICATE-----" not in ca_certs:
            logger.warning("ca_certs value too large and not PEM; ignoring.")
            return None

        # If it looks like a path, normalize/expand/resolve and enforce approved root.
        try:
            base = self._cert_dir.resolve()
            p_in = Path(ca_certs).expanduser()

            # If relative, interpret relative to approved root.
            if not p_in.is_absolute():
                p_norm = (base / p_in).resolve()
            else:
                # Absolute: resolve symlinks/.. and then require under base.
                p_norm = p_in.resolve()

            # Enforce: must be contained within approved base.
            try:
                p_norm.relative_to(base)
            except ValueError:
                logger.warning(
                    "Rejected ca_certs file outside of approved directory: %s", p_norm
                )
                return None

            # Only allow existing regular files.
            if p_norm.is_file():
                # Optional sanity: reject absurdly large files
                with contextlib.suppress(Exception):
                    if p_norm.stat().st_size > MAX_CHARS:
                        logger.warning("ca_certs file too large; ignoring.")
                        return None
                return str(p_norm)
        except Exception:
            # Fall through to treat as content
            pass

        # Treat anything that *looks* like PEM as content and materialize it.
        content = self._unescape_newlines(ca_certs.strip())
        if self._looks_like_pem(content):
            digest = hashlib.sha256(content.encode("utf-8")).hexdigest()[:16]
            cached = self._pem_cache.get(digest)
            if cached and Path(cached).exists():
                return cached

            target = self._cert_dir / f"elastic_ca_{digest}.pem"

            # A concurrent caller (e.g. from Redis-cached fast path) may have already
            # written this file between the _pem_cache miss and here.
            if target.is_file():
                self._pem_cache[digest] = str(target)
                return str(target)

            # Ensure cert dir still exists — it is created at __init__ time but
            # may have been cleaned up by the OS or a container runtime since then.
            self._cert_dir.mkdir(parents=True, exist_ok=True)

            # Ensure cert dir has restrictive permissions.
            with contextlib.suppress(Exception):
                os.chmod(self._cert_dir, 0o700)

            # Use NamedTemporaryFile for exclusive creation (O_CREAT|O_EXCL
            # internally) so concurrent callers and stale .tmp files from
            # unclean shutdowns cannot clobber each other's writes.
            tmp_path: Path | None = None
            try:
                with tempfile.NamedTemporaryFile(
                    mode="w",
                    dir=self._cert_dir,
                    prefix=f".elastic_ca_{digest}_",
                    suffix=".tmp",
                    delete=False,
                    encoding="utf-8",
                ) as tf:
                    tf.write(content)
                    tmp_path = Path(tf.name)
                with contextlib.suppress(Exception):
                    os.chmod(tmp_path, 0o600)
                os.replace(tmp_path, target)
            except FileNotFoundError as e:
                # Narrow recovery: ENOENT from os.replace means a concurrent
                # caller already renamed our tmp file to the target.  Only
                # suppress if the target is now a valid file.
                with contextlib.suppress(Exception):
                    if tmp_path is not None:
                        tmp_path.unlink(missing_ok=True)
                if target.is_file():
                    self._pem_cache[digest] = str(target)
                    return str(target)
                logger.error(f"Failed to materialize CA certs: {e}")
                raise
            except Exception as e:
                # All other errors (permission, IO, etc.) are real failures —
                # clean up and re-raise without masking.
                with contextlib.suppress(Exception):
                    if tmp_path is not None:
                        tmp_path.unlink(missing_ok=True)
                logger.error(f"Failed to materialize CA certs: {e}")
                raise

            self._pem_cache[digest] = str(target)
            return str(target)

        # Not PEM and not an existing approved file.
        logger.warning(
            "ca_certs value did not look like an approved file path or PEM; "
            "ignoring and proceeding without custom CA bundle"
        )
        return None

    def _client_kwargs_with_materialized_certs(self, cfg: ElasticConfig) -> dict:
        """Build client kwargs with a materialized CA cert path if supplied."""
        kw = cfg.client_kwargs()
        path = self._materialize_ca_certs(kw.get("ca_certs"))

        if path:
            kw["ca_certs"] = path
        else:
            kw.pop("ca_certs", None)

        return kw

    # --------- ES lifecycle

    @staticmethod
    def _describe_connection_failure(cfg: ElasticConfig, exc: Exception) -> dict:
        """Turn an ES client exception into a structured, UI-friendly diagnosis.

        Returns a dict with:
        - ``status``: the HTTP status code when the failure was an API response
          (e.g. 401/403), else ``None`` for transport/TLS errors.
        - ``reason``: a short human-readable explanation of the likely cause.

        This is what lets ``/config/test`` explain *why* a ping failed (bad
        credentials vs. TLS vs. unreachable host) instead of the opaque
        "Ping failed for provided config".
        """
        if isinstance(exc, ApiError):
            status = getattr(getattr(exc, "meta", None), "status", None)
            if status == 401:
                reason = "authentication failed — check basic_user / basic_pass"
            elif status == 403:
                reason = "authorization failed — user lacks required privileges"
            else:
                reason = f"Elasticsearch returned an error response ({exc})"
            return {"status": status, "reason": reason}

        if isinstance(exc, ESConnectionTimeout):
            return {
                "status": None,
                "reason": f"connection timed out after {cfg.request_timeout}s",
            }

        if isinstance(exc, ESTlsError):
            return {
                "status": None,
                "reason": (
                    f"TLS error ({exc}). For a self-signed or port-forwarded "
                    "cluster whose certificate does not match the host, set "
                    "verify_certs=false."
                ),
            }

        if isinstance(exc, (ESConnectionError, ESTransportError)):
            return {
                "status": None,
                "reason": f"could not reach Elasticsearch at {cfg.host} ({exc})",
            }

        return {"status": None, "reason": str(exc) or type(exc).__name__}

    async def test_connection(self, cfg: ElasticConfig) -> dict:
        """Test the provided ES config, returning ``ok`` plus a diagnosis.

        On success: ``{"ok": True, "status": 200, "info": <cluster info>}``.
        On failure: ``{"ok": False, "status": <http status|None>,
        "reason": <cause>}`` so callers can surface the real reason.
        """
        tmp = AsyncElasticsearch(**self._client_kwargs_with_materialized_certs(cfg))
        try:
            info = await tmp.info()
            return {"ok": True, "status": 200, "reason": None, "info": info}
        except (
            ApiError,
            ESConnectionTimeout,
            ESTlsError,
            ESConnectionError,
            ESTransportError,
        ) as e:
            diagnosis = self._describe_connection_failure(cfg, e)
            logger.info(
                "Config test failed: status=%s reason=%s",
                diagnosis.get("status"),
                diagnosis.get("reason"),
            )
            return {"ok": False, **diagnosis}
        finally:
            with contextlib.suppress(Exception):
                await tmp.close()

    async def apply_connection(self, cfg: ElasticConfig) -> None:
        """Atomically apply the provided ES config after validating it.

        On success:
        - local manager's client + config are updated
        - the per-process ready event is set
        - cluster-wide elastic.ready marker is touched
        - cluster-wide elastic status is set to 'complete'

        On failure:
        - local client is not replaced
        - cluster-wide elastic status is set to 'error' with the failure message
        """
        async with self._lock:
            # Cluster-wide: mark we are actively trying to connect
            await set_elastic_status_in_progress()

            new_client = AsyncElasticsearch(
                **self._client_kwargs_with_materialized_certs(cfg)
            )
            try:
                # info() validates reachability + auth and raises on any
                # non-2xx, so we can diagnose the real cause on failure.
                await new_client.info()
            except Exception as e:
                # Record the error cluster-wide, but keep any existing working client
                diagnosis = self._describe_connection_failure(cfg, e)
                status = diagnosis.get("status")
                reason = diagnosis.get("reason")
                msg = (
                    f"HTTP {status}: {reason}"
                    if status is not None
                    else (reason or f"{type(e).__name__}: {e}")
                )
                await set_elastic_status_error(msg)

                with contextlib.suppress(Exception):
                    await new_client.close()
                logger.error(f"Failed to apply Elasticsearch connection: {msg}")
                raise

            old = self._client
            self._client = new_client
            self._config = cfg
            self._ready.set()

            if old is not None:
                with contextlib.suppress(Exception):
                    await old.close()

            # Cluster-wide: we now have a known-good config
            await mark_elastic_ready()
            await set_elastic_status_complete()
            logger.info("Elasticsearch connection applied successfully")

    async def close(self) -> None:
        """Close managed resources on process shutdown.

        This is best-effort cleanup and intentionally suppresses per-resource
        failures so a single close error does not block remaining shutdown work.
        """
        if self._client is not None:
            with contextlib.suppress(Exception):
                await self._client.close()
            self._client = None
            self._config = None
            self._ready.clear()

        with contextlib.suppress(Exception):
            await self._akv.aclose()

        for pem_path in list(self._pem_cache.values()):
            with contextlib.suppress(Exception):
                Path(pem_path).unlink(missing_ok=True)
        self._pem_cache.clear()

    # --------- AKV (per-secret) persistence

    def _get_loaded(self, name: str, *, use_cache: bool = False) -> LoadedSecret | None:
        """Return LoadedSecret or None."""
        return self._akv.get_secret(name)

    def _get_loaded_safe(
        self, name: str, *, use_cache: bool = False
    ) -> LoadedSecret | None:
        """Legacy-safe secret load that degrades to None on read failure."""
        try:
            return self._get_loaded(name, use_cache=use_cache)
        except Exception as e:
            logger.warning(f"AKV get_secret failed for '{name}': {e}")
            return None

    def get_secret_text(self, name: str, *, use_cache: bool = False) -> str | None:
        """Return the text value of the named secret, or None if not found."""
        ls = self._get_loaded_safe(name, use_cache=use_cache)
        return None if ls is None else ls.value

    def _akv_cache_key(self, name: str) -> str:
        # Return a logical cache key without service prefix.
        # Cache adds service prefix via key_prefix in redis_runtime.
        separator = getattr(get_key_builder(), "separator", ":")
        return (
            KeyBuilder(prefix="", separator=separator)
            .ns("akv_secret", version=1)
            .key(name)
        )

    async def _load_secret_payload(
        self, name: str, *, use_cache: bool = False
    ) -> dict[str, Any]:
        loaded = await asyncio.to_thread(self._get_loaded, name, use_cache=use_cache)
        if loaded is None:
            return {
                "found": False,
                "value": None,
                "version": None,
                "content_type": None,
            }
        return {
            "found": True,
            "value": loaded.value,
            "version": loaded.version,
            "content_type": loaded.content_type,
        }

    async def get_secret_payload_cached(
        self, name: str, *, use_cache: bool = False
    ) -> dict[str, Any]:
        """Return AKV secret payload using Redis read-through cache."""
        if not use_cache:
            return await self._load_secret_payload(name, use_cache=False)

        try:
            cache = get_cache()
            key = self._akv_cache_key(name)
            payload = await cache.get_or_set_json(
                key=key,
                ttl_s=settings.AKV_REDIS_CACHE_TTL_S,
                loader=lambda: self._load_secret_payload(name, use_cache=use_cache),
            )
            if isinstance(payload, dict) and not payload.get("found", True):
                try:
                    await cache.set_json(
                        key, payload, ttl_s=settings.AKV_REDIS_NOT_FOUND_TTL_S
                    )
                except Exception as exc:
                    logger.warning(
                        "Failed to set short negative TTL for AKV key '%s': %s",
                        name,
                        exc,
                    )
            return (
                payload
                if isinstance(payload, dict)
                else {"found": False, "value": None}
            )
        except (RedisError, RuntimeError) as exc:
            logger.warning("Redis AKV cache unavailable for '%s': %s", name, exc)
            return await self._load_secret_payload(name, use_cache=use_cache)

    async def get_secret_text_cached(
        self, name: str, *, use_cache: bool = False
    ) -> str | None:
        """Return the text value of the named secret using Redis cache, or None if not found."""  # noqa: E501
        payload = await self.get_secret_payload_cached(name, use_cache=use_cache)
        if not payload.get("found"):
            return None
        value = payload.get("value")
        return value if isinstance(value, str) else None

    async def invalidate_secret_cache(self, name: str) -> None:
        """Best-effort Redis cache invalidation for one AKV secret key."""
        try:
            await get_cache().delete(self._akv_cache_key(name))
        except Exception as exc:
            logger.warning(
                "Failed invalidating AKV Redis cache for '%s': %s", name, exc
            )

    async def invalidate_secret_caches(self, names: list[str]) -> None:
        """Best-effort Redis cache invalidation for multiple AKV secret keys."""
        keys = [self._akv_cache_key(name) for name in names]
        try:
            await get_cache().delete(*keys)
        except Exception as exc:
            logger.warning(
                "Failed invalidating AKV Redis cache keys %s: %s", names, exc
            )

    def _build_config_from_values(
        self,
        url: str | None,
        user: str | None,
        password: str | None,
        http_ca: str | None,
    ) -> ElasticConfig | None:
        """Create ElasticConfig (or None if url missing)."""
        if not url:
            return None

        # Only verify certs when AKV provided a CA bundle/path.
        verify_certs = bool(http_ca)

        return ElasticConfig(
            host=url,
            basic_user=user or None,
            basic_pass=password or None,
            ca_certs=http_ca if verify_certs else None,
            verify_certs=verify_certs,
        )

    def load_record_from_akv(
        self, *, use_cache: bool = False
    ) -> tuple[ElasticConfigResponse, str] | None:
        """Load ElasticConfigResponse from individual AKV secrets."""
        s = self._secrets

        url = self.get_secret_text(s.url, use_cache=use_cache)
        user = self.get_secret_text(s.user, use_cache=use_cache)
        pwd = self.get_secret_text(s.password, use_cache=use_cache)
        ca = self.get_secret_text(s.http_ca, use_cache=use_cache)
        admin = self.get_secret_text(s.admin_email, use_cache=use_cache)

        cfg = self._build_config_from_values(url, user, pwd, ca)
        if cfg is None:
            return None  # cannot construct a useful config without es-url

        # pull versions for traceability
        ver_parts: list[str] = []
        for name in (s.url, s.user, s.password, s.http_ca, s.admin_email):
            ls = self._get_loaded_safe(name, use_cache=use_cache)
            v = "" if ls is None else (ls.version or "")
            ver_parts.append(f"{name}:{v}")
        combined_version = "|".join(ver_parts)

        rec = ElasticConfigResponse(
            config=cfg,
            admin_email=admin if admin else None,
        )
        return rec, combined_version

    async def load_record_from_akv_cached(
        self, *, use_cache: bool = False
    ) -> tuple[ElasticConfigResponse, str] | None:
        """Load ElasticConfigResponse with Redis-backed read-through secret cache."""
        s = self._secrets
        (
            url_payload,
            user_payload,
            pwd_payload,
            ca_payload,
            admin_payload,
        ) = await asyncio.gather(
            self.get_secret_payload_cached(s.url, use_cache=use_cache),
            self.get_secret_payload_cached(s.user, use_cache=use_cache),
            self.get_secret_payload_cached(s.password, use_cache=use_cache),
            self.get_secret_payload_cached(s.http_ca, use_cache=use_cache),
            self.get_secret_payload_cached(s.admin_email, use_cache=use_cache),
        )

        url = url_payload.get("value") if url_payload.get("found") else None
        user = user_payload.get("value") if user_payload.get("found") else None
        pwd = pwd_payload.get("value") if pwd_payload.get("found") else None
        ca = ca_payload.get("value") if ca_payload.get("found") else None
        admin = admin_payload.get("value") if admin_payload.get("found") else None

        found_flags = {
            s.url: bool(url_payload.get("found")),
            s.user: bool(user_payload.get("found")),
            s.password: bool(pwd_payload.get("found")),
            s.http_ca: bool(ca_payload.get("found")),
            s.admin_email: bool(admin_payload.get("found")),
        }
        logger.info(
            "AKV ES config probe completed.",
            metadata={
                "akv_secret_presence": found_flags,
                "use_cache": use_cache,
            },
        )

        cfg = self._build_config_from_values(url, user, pwd, ca)
        if cfg is None:
            logger.warning(
                "AKV ES config probe could not build a usable config.",
                metadata={
                    "akv_secret_presence": found_flags,
                    "missing_required_secret": s.url,
                },
            )
            return None

        combined_version = "|".join(
            [
                f"{s.url}:{url_payload.get('version') or ''}",
                f"{s.user}:{user_payload.get('version') or ''}",
                f"{s.password}:{pwd_payload.get('version') or ''}",
                f"{s.http_ca}:{ca_payload.get('version') or ''}",
                f"{s.admin_email}:{admin_payload.get('version') or ''}",
            ]
        )

        rec = ElasticConfigResponse(config=cfg, admin_email=admin if admin else None)
        return rec, combined_version

    def save_record_to_akv(self, rec: ElasticConfigRecord) -> str:
        """Persist the config/admin_email into five separate AKV secrets."""
        s = self._secrets
        cfg = rec.config

        url = cfg.host or (cfg.hosts[0] if cfg.hosts else "")
        user = cfg.basic_user or ""
        pwd = cfg.basic_pass or ""
        ca = cfg.ca_certs or ""
        admin = rec.admin_email or ""

        versions: dict[str, str] = {}
        try:
            versions[s.url] = self._akv.set_secret(s.url, url)
            versions[s.user] = self._akv.set_secret(s.user, user)
            versions[s.password] = self._akv.set_secret(s.password, pwd)
            versions[s.http_ca] = self._akv.set_secret(s.http_ca, ca)
            versions[s.admin_email] = self._akv.set_secret(s.admin_email, admin)
        except Exception as e:
            logger.error(f"Failed to persist ES secrets to AKV: {e}")
            raise

        return "|".join(f"{k}:{v}" for k, v in versions.items())

    async def save_record_to_akv_async(self, rec: ElasticConfigRecord) -> str:
        """Persist ES secrets and invalidate Redis AKV cache entries."""
        version = await asyncio.to_thread(self.save_record_to_akv, rec)
        await self.invalidate_secret_caches(
            [
                self._secrets.url,
                self._secrets.user,
                self._secrets.password,
                self._secrets.http_ca,
                self._secrets.admin_email,
            ]
        )
        return version

    def record_exists_in_akv(self) -> bool:
        """Return True only if the mandatory es-url secret exists."""
        s = self._secrets
        try:
            return bool(self._akv.exists(s.url))
        except Exception as e:
            logger.warning(f"Failed to check AKV existence: {e}")
            return False


# Singleton manager (used via DI to create services)
ecm = ElasticConnectionManager()
