"""Utilities for building ElasticsearchDocumentStore instances from AKV secrets."""

import contextlib
import hashlib
import os
import tempfile
from dataclasses import dataclass
from pathlib import Path

from haystack_integrations.document_stores.elasticsearch import (
    ElasticsearchDocumentStore,
)
from library_ai_akv_client.akv_manager import AKVManager
from library_ai_logging.logging_config import setup_logging


@dataclass(frozen=True)
class ElasticSecretNames:
    """Names of the AKV secrets used for Elasticsearch connection."""

    url: str = "es-url"
    user: str = "es-user"
    password: str = "es-password"
    http_ca: str = "es-http-ca"


@dataclass(frozen=True)
class ElasticConnectionSettings:
    """Simple container for Elasticsearch connection settings."""

    url: str
    basic_auth: tuple[str, str] | None = None  # (username, password) tuple
    ca_certs: str | None = None  # May be PEM content or a filesystem path
    verify_certs: bool = False


class ElasticAKVConnectionManager:
    """Minimal helper to build Haystack ElasticsearchDocumentStore from AKV.

    Responsibilities:
    - Fetch connection details (URL, user, password, CA cert) from AKV via AKVManager.
    - Optionally materialize CA cert PEM content to a temp file.
    - Provide a small factory for ElasticsearchDocumentStore instances per index.
    """

    def __init__(
        self,
        *,
        akv_manager: AKVManager | None = None,
        secret_names: ElasticSecretNames | None = None,
        service_name: str = "service-ai-workflow",
    ) -> None:
        """Initialize the manager with AKVManager and secret names."""
        self.logger = setup_logging(service_name)
        self._akv = akv_manager or AKVManager(service_name=service_name)
        self._secrets = secret_names or ElasticSecretNames()

        # Cache:
        self._settings: ElasticConnectionSettings | None = None
        self._stores: dict[str, ElasticsearchDocumentStore] = {}

        # Temp directory for materialized CA certs
        self._cert_dir = Path(tempfile.gettempdir()) / "service-ai-workflow" / "certs"
        self._cert_dir.mkdir(parents=True, exist_ok=True)
        self._pem_cache: dict[str, str] = {}  # sha256 -> file path

    # ------------------------------------------------------------------
    # AKV helpers
    # ------------------------------------------------------------------
    def _get_secret(self, name: str, *, use_cache: bool = True) -> str | None:
        """Return the string value of a secret or None."""
        try:
            value = self._akv.get_value(name, use_cache=use_cache)
            if value is None:
                self.logger.debug("AKV secret '%s' not found", name)
            return value
        except Exception as e:  # pragma: no cover - defensive
            self.logger.warning("Failed to read AKV secret '%s': %s", name, e)
            return None

    def _looks_like_pem(self, text: str) -> bool:
        """Heuristic: does this look like PEM content?."""
        return (
            "-----BEGIN CERTIFICATE-----" in text
            and "-----END CERTIFICATE-----" in text
        )

    def _materialize_ca_certs(self, ca_certs: str | None) -> str | None:
        """If value looks like PEM, write to a temp file and return path.

        Otherwise, return the value unchanged (it may already be a filesystem path).
        """
        if not ca_certs:
            return None

        trimmed = ca_certs.strip()
        if not trimmed:
            return None

        # If it looks like PEM, write to a stable hashed file
        if self._looks_like_pem(trimmed):
            digest = hashlib.sha256(trimmed.encode("utf-8")).hexdigest()[:16]
            if digest in self._pem_cache and Path(self._pem_cache[digest]).exists():
                return self._pem_cache[digest]

            target = self._cert_dir / f"elastic_ca_{digest}.pem"
            tmp = self._cert_dir / f".elastic_ca_{digest}.tmp"

            print(target)
            print(tmp)

            try:
                with tmp.open("w", encoding="utf-8") as f:
                    f.write(trimmed)
                os.chmod(tmp, 0o600)
                os.replace(tmp, target)
                self._pem_cache[digest] = str(target)
                return str(target)
            except Exception as e:  # pragma: no cover - defensive
                self.logger.error("Failed to materialize CA certs: %s", e)
                with contextlib.suppress(Exception):
                    tmp.unlink(missing_ok=True)  # type: ignore[arg-type]
                return None

        # Otherwise, just return as-is (e.g., already a file path)
        return trimmed

    # ------------------------------------------------------------------
    # Connection settings
    # ------------------------------------------------------------------
    def load_settings(self, *, use_cache: bool = True) -> ElasticConnectionSettings:
        """Load Elasticsearch connection settings from AKV (with simple caching)."""
        if self._settings is not None and use_cache:
            return self._settings

        s = self._secrets
        url = self._get_secret(s.url, use_cache=use_cache)
        # url = "https://localhost:59909"
        if not url:
            raise RuntimeError("AKV secret for Elasticsearch URL is missing")

        user = self._get_secret(s.user, use_cache=use_cache)
        pwd = self._get_secret(s.password, use_cache=use_cache)
        ca = self._get_secret(s.http_ca, use_cache=use_cache)

        ca_path = self._materialize_ca_certs(ca) if ca else None

        # basic_auth is a tuple if both user and pwd exist, otherwise None
        basic_auth = (user, pwd) if user and pwd else None

        self._settings = ElasticConnectionSettings(
            url=url,
            basic_auth=basic_auth,
            ca_certs=ca_path,
            verify_certs=False,
        )
        self.logger.info("Loaded Elasticsearch connection settings from AKV")
        return self._settings

    # ------------------------------------------------------------------
    # DocumentStore factory
    # ------------------------------------------------------------------
    def get_document_store(
        self,
        index: str,
        *,
        use_cache: bool = True,
        recreate: bool = False,
        **extra_kwargs,
    ) -> ElasticsearchDocumentStore:
        """Return (and optionally cache) an ElasticsearchDocumentStore for `index`.

        Args:
            index: Index name to bind the document store to.
            use_cache: If True, reuse existing store for the same index.
            recreate: If True, force creation of a new store for that index.
            extra_kwargs: Extra keyword args passed to ElasticsearchDocumentStore.
                          (e.g., embedding_dim, similarity, etc.)

        Raises:
            RuntimeError if required AKV secrets are missing.

        """
        if use_cache and not recreate and index in self._stores:
            return self._stores[index]

        cfg = self.load_settings(use_cache=use_cache)

        init_kwargs: dict[str, object] = {
            "hosts": [cfg.url],
            "index": index,
            "verify_certs": cfg.verify_certs,
        }

        if cfg.basic_auth:
            init_kwargs["basic_auth"] = cfg.basic_auth
        if cfg.ca_certs:
            init_kwargs["ca_certs"] = cfg.ca_certs

        # Allow caller to override/extend defaults (e.g. similarity, embedding_dim)
        init_kwargs.update(extra_kwargs)

        store = ElasticsearchDocumentStore(**init_kwargs)
        if use_cache and not recreate:
            self._stores[index] = store

        self.logger.info("Created ElasticsearchDocumentStore for index '%s'", index)
        return store


# Singleton-style instance if you want a shared manager
elastic_akv_manager = ElasticAKVConnectionManager()
