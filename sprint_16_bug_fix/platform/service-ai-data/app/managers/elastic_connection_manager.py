# app/services/elastic_connection_manager.py
"""Manages Elasticsearch client lifecycle, readiness, and AKV persistence for ES."""


import asyncio
import contextlib
import hashlib
import os
import tempfile
from pathlib import Path

from elasticsearch import AsyncElasticsearch
from library_ai_logging.logging_config import setup_logging

from app.core.config import settings
from app.models.elastic_connection import ElasticConfig, ElasticConfigRecord
from app.services.akv_service import AKVService, LoadedSecret

logger = setup_logging("service-ai-data")


class ElasticConnectionManager:
    """Owns ES client lifecycle (create/test/swap/close) + AKV persistence."""

    def __init__(
        self,
        *,
        akv: AKVService | None = None,
        akv_vault_name: str | None = None,
        akv_secret_name: str | None = None,
    ) -> None:
        """Initialize the manager with optional AKV service or vault/secret names."""
        self._client: AsyncElasticsearch | None = None
        self._ready = asyncio.Event()
        self._lock = asyncio.Lock()
        self._config: ElasticConfig | None = None
        self._akv = akv or AKVService(
            vault_name=akv_vault_name or settings.AKV_VAULT_NAME
        )
        self._akv_secret_name = akv_secret_name or settings.AKV_SECRET_NAME

        self._cert_dir = Path(tempfile.gettempdir()) / "service-ai-data" / "certs"
        self._cert_dir.mkdir(parents=True, exist_ok=True)
        self._pem_cache: dict[str, str] = {}  # sha256 -> file path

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

    def _materialize_ca_certs(self, ca_certs: str | None) -> str | None:
        """Materialize CA certs to a file if needed, return path or None.

        If ca_certs is a path that exists, return it.
        If it's PEM content, write it to a stable file and return that path.
        Otherwise return as-is.
        """
        if not ca_certs:
            return None

        p = Path(ca_certs)
        if p.exists():
            return str(p)

        content = ca_certs.strip()
        if "-----BEGIN CERTIFICATE-----" in content:
            digest = hashlib.sha256(content.encode("utf-8")).hexdigest()[:16]
            cached = self._pem_cache.get(digest)
            if cached and Path(cached).exists():
                return cached

            target = self._cert_dir / f"elastic_ca_{digest}.pem"
            if not target.exists():
                with target.open("w", encoding="utf-8") as f:
                    f.write(content)
                with contextlib.suppress(Exception):
                    os.chmod(target, 0o600)
            self._pem_cache[digest] = str(target)
            return str(target)

        # Not a PEM block and not an existing path: leave as-is
        return ca_certs

    def _client_kwargs_with_materialized_certs(self, cfg: ElasticConfig) -> dict:
        kw = cfg.client_kwargs()
        kw["ca_certs"] = self._materialize_ca_certs(kw.get("ca_certs"))
        return kw

    # --------- ES lifecycle

    async def test_connection(self, cfg: ElasticConfig) -> dict:
        """Test the provided config by creating a temp client and pinging."""
        tmp = AsyncElasticsearch(**self._client_kwargs_with_materialized_certs(cfg))
        try:
            ok = await tmp.ping()
            info = await tmp.info() if ok else None
            return {"ok": bool(ok), "info": info}
        finally:
            with contextlib.suppress(Exception):
                await tmp.close()

    async def apply_connection(self, cfg: ElasticConfig) -> None:
        """Apply the provided config by creating a new client, pinging, and swapping."""
        async with self._lock:
            new_client = AsyncElasticsearch(
                **self._client_kwargs_with_materialized_certs(cfg)
            )
            try:
                ok = await new_client.ping()
                if not ok:
                    raise RuntimeError("Elasticsearch ping failed for provided config")
            except Exception:
                with contextlib.suppress(Exception):
                    await new_client.close()
                raise

            old = self._client
            self._client = new_client
            self._config = cfg
            self._ready.set()

            if old is not None:
                with contextlib.suppress(Exception):
                    await old.close()

            logger.info("Elasticsearch connection applied successfully")

    def load_record_from_akv(
        self, *, use_cache: bool = True
    ) -> tuple[ElasticConfigRecord, str] | None:
        """Load ElasticConfigRecord (config + admin_email)."""
        if not self._akv_secret_name:
            raise RuntimeError("AKV not configured: secret name is missing")
        akv = self._akv
        result = akv.get_json(
            self._akv_secret_name, model=ElasticConfigRecord, use_cache=use_cache
        )
        if result is None:
            return None
        rec, version = result
        assert isinstance(rec, ElasticConfigRecord)
        return rec, version

    def get_secret_text(self, name: str, *, use_cache: bool = True) -> str | None:
        """Return the secret value as text, or None if not found."""
        akv = self._akv
        secret: LoadedSecret | None = akv.get_secret(name, use_cache=use_cache)
        return None if secret is None else secret.value

    def save_record_to_akv(self, rec: ElasticConfigRecord) -> str:
        """Save ElasticConfigRecord to AKV."""
        if not self._akv_secret_name:
            raise RuntimeError("AKV not configured: secret name is missing")
        akv = self._akv
        return akv.set_json(
            self._akv_secret_name, rec, tags={"model": "ElasticConfigRecord"}
        )

    def record_exists_in_akv(self) -> bool:
        """Return True if the ElasticConfigRecord secret exists in AKV."""
        if not self._akv_secret_name:
            raise RuntimeError("AKV not configured: secret name is missing")
        akv = self._akv
        return akv.exists(self._akv_secret_name)

    def build_default_config_from_settings(self) -> ElasticConfig:
        """Build an ElasticConfig from settings (public API uses host:str)."""
        return ElasticConfig(
            host=settings.ELASTICSEARCH_HOST,
            basic_user=settings.ELASTICSEARCH_USER,
            basic_pass=settings.ELASTICSEARCH_PASSWORD,
            ca_certs=settings.ELASTICSEARCH_CA_PATH,
            verify_certs=True,
            request_timeout=30.0,
        )


# Singleton manager (used via DI to create services)
ecm = ElasticConnectionManager()
