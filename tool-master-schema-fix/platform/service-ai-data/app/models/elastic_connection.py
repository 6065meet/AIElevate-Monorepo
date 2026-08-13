"""ElasticConfig model for managing Elasticsearch connection settings."""

from pydantic import BaseModel, EmailStr, Field, model_validator


class ElasticConfig(BaseModel):
    """Public API prefers a single 'host', but we normalize to 'hosts' internally."""

    # Preferred external field
    host: str | None = None
    # Internal/backing list (required by AsyncElasticsearch and client_kwargs())
    hosts: list[str] = Field(default_factory=list)

    basic_user: str | None = None
    basic_pass: str | None = None
    ca_certs: str | None = None
    verify_certs: bool = True
    request_timeout: float = 20.0

    @model_validator(mode="after")
    def _normalize_hosts(self):
        # If only 'host' provided, map to ['host']
        if self.host and not self.hosts:
            self.hosts = [self.host]

        # If only 'hosts' provided and it's singleton, reflect to 'host'
        if self.hosts and not self.host and len(self.hosts) == 1:
            self.host = self.hosts[0]

        # NOTE: We do NOT enforce presence; empty is allowed by design.
        return self

    def client_kwargs(self) -> dict:
        """Build kwargs for AsyncElasticsearch. Always emit 'hosts': [..]."""
        kw = {
            "hosts": self.hosts,
            "verify_certs": self.verify_certs,
            "request_timeout": self.request_timeout,
        }

        if self.ca_certs:
            kw["ca_certs"] = self.ca_certs
        if self.basic_user and self.basic_pass:
            # ES 8+: 'basic_auth'; ES 7 would be 'http_auth'
            kw["basic_auth"] = (self.basic_user, self.basic_pass)
        return kw


class ElasticConfigRecord(BaseModel):
    """What we store in AKV (NOT in Elasticsearch)."""

    config: ElasticConfig
    admin_email: str = Field(..., description="Admin contact for outages")


class ElasticConfigResponse(BaseModel):
    """Response model for the API, allowing admin_email to be optional."""

    config: ElasticConfig
    admin_email: EmailStr | None = Field(
        None, description="Admin contact for outages (may be null if not set)"
    )
