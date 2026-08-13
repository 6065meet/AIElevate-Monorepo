"""Pydantic settings for Redis client configuration."""

from pydantic import ConfigDict, field_validator
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Environment-backed settings for Redis and key defaults.

    This model defines safe defaults for local development and applies
    validation for high-impact connection fields.
    """

    model_config = ConfigDict(extra="ignore", env_file=".env")

    REDIS_URL: str = "redis://localhost:61190/0"
    REDIS_MODE: str = "standalone"
    REDIS_DB: int = 0
    REDIS_USERNAME: str | None = None
    REDIS_PASSWORD: str | None = None

    REDIS_SOCKET_TIMEOUT_S: float = 0.5
    REDIS_CONNECT_TIMEOUT_S: float = 0.5
    REDIS_HEALTH_CHECK_INTERVAL_S: int = 30
    REDIS_MAX_CONNECTIONS: int = 200
    REDIS_DECODE_RESPONSES: bool = False

    REDIS_SSL: bool = False
    REDIS_SSL_CERT_REQS: str | None = None

    REDIS_CLUSTER_NODES: str | None = None
    REDIS_CLUSTER_READ_FROM_REPLICAS: bool = False

    REDIS_KEY_PREFIX: str = ""
    APP_NAME: str = "claims"
    ENV_NAME: str = "dev"

    @field_validator("REDIS_URL")
    @classmethod
    def validate_redis_url(cls, value: str) -> str:
        """Validate that Redis URL is non-empty.

        Args:
            value: Raw URL setting value.

        Returns:
            str: Validated URL string.

        Raises:
            ValueError: If URL is empty or whitespace.

        """
        if not value or not value.strip():
            raise ValueError("REDIS_URL cannot be empty")
        return value

    @field_validator("REDIS_SOCKET_TIMEOUT_S", "REDIS_CONNECT_TIMEOUT_S")
    @classmethod
    def validate_timeouts(cls, value: float) -> float:
        """Validate timeout settings are positive.

        Args:
            value: Timeout value in seconds.

        Returns:
            float: Validated timeout value.

        Raises:
            ValueError: If timeout is not greater than zero.

        """
        if value <= 0:
            raise ValueError("Timeouts must be > 0")
        return value

    @field_validator("REDIS_MAX_CONNECTIONS")
    @classmethod
    def validate_max_connections(cls, value: int) -> int:
        """Validate max connection pool size.

        Args:
            value: Max connections setting.

        Returns:
            int: Validated max connection value.

        Raises:
            ValueError: If max connections is not greater than zero.

        """
        if value <= 0:
            raise ValueError("REDIS_MAX_CONNECTIONS must be > 0")
        return value

    @field_validator("REDIS_MODE")
    @classmethod
    def validate_mode(cls, value: str) -> str:
        """Validate Redis mode.

        Args:
            value: Raw mode setting value.

        Returns:
            str: Lowercase normalized mode.

        Raises:
            ValueError: If mode is not `standalone` or `cluster`.

        """
        mode = value.strip().lower()
        if mode not in {"standalone", "cluster"}:
            raise ValueError("REDIS_MODE must be one of: standalone, cluster")
        return mode


settings = Settings()
