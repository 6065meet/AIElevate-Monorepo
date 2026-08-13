"""Application configuration using Pydantic settings."""

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # PostgreSQL Configuration
    postgres_host: str = Field(default="localhost", description="PostgreSQL host")
    postgres_port: int = Field(default=5432, description="PostgreSQL port")
    postgres_user: str = Field(default="virgo_user", description="PostgreSQL username")
    postgres_password: str = Field(
        default="virgo_password", description="PostgreSQL password"
    )
    postgres_database: str = Field(
        default="virgo_db", description="PostgreSQL database name"
    )

    # API Keys (comma-separated)
    virgo_api_keys: str = Field(
        default="dev-key-1,dev-key-2", description="Comma-separated API keys"
    )

    # Service Configuration
    service_name: str = Field(
        default="service-sre-virgo-data", description="Service name"
    )
    environment: str = Field(default="development", description="Environment name")
    log_level: str = Field(default="INFO", description="Logging level")

    # Observability
    otel_service_name: str = Field(
        default="service-sre-virgo-data", description="OTEL service name"
    )
    prometheus_enabled: bool = Field(default=True, description="Enable Prometheus")

    # Optional: Disable auth for local development
    disable_auth: bool = Field(
        default=False, description="Disable authentication (dev only)"
    )

    @property
    def database_url(self) -> str:
        """Construct async PostgreSQL connection URL."""
        return (
            f"postgresql+asyncpg://{self.postgres_user}:{self.postgres_password}"
            f"@{self.postgres_host}:{self.postgres_port}/{self.postgres_database}"
        )

    @property
    def sync_database_url(self) -> str:
        """Construct sync PostgreSQL connection URL for Alembic."""
        return (
            f"postgresql://{self.postgres_user}:{self.postgres_password}"
            f"@{self.postgres_host}:{self.postgres_port}/{self.postgres_database}"
        )

    @property
    def api_keys_list(self) -> list[str]:
        """Parse API keys from comma-separated string."""
        return [key.strip() for key in self.virgo_api_keys.split(",") if key.strip()]


settings = Settings()
