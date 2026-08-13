"""Configuration settings for the application."""

from pydantic import ConfigDict
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Configuration settings for the application."""

    SERVICE_NAME: str = "service-ai-executor"

    model_config = ConfigDict(extra="ignore", env_file=".env")

    DATA_SERVICE_URL: str = "http://localhost:8001"
    RELATIONAL_DATA_SERVICE_URL: str = "http://localhost:8002"
    CONNECTIONS_SERVICE_URL: str = "http://localhost:8003"
    WORKFLOW_SERVICE_URL: str = "http://localhost:8009"
    FEATURE_FLAG_SERVICE_URL: str | None = "http://localhost:8000"
    ELASTIC_INDEX: str = "workflow_executions"
    AILEVATE_CUSTOMER_ENVIRONMENT: str = "dev-env"
    REDIS_URL: str = "redis://localhost:6379"
    REDIS_DB: int = 0
    REDIS_PASSWORD: str | None = None
    WORKFLOW_REDIS_KEY_PREFIX: str = "service-ai-workflow"
    PIPELINE_INTERRUPTION_FEATURE_FLAG: str = (
        "release-ai-11224-allow-pipeline-interruption"
    )
    INTERRUPT_SIGNAL_TTL: int = 300
    EXECUTION_RUNTIME_REDIS_KEY_PREFIX: str = "execution-runtime"
    DENIED_CLAIMS_PIPELINE_SLUG: str = "denied-claims"
    DENIED_CLAIMS_RUNTIME_TTL_SECONDS: int = 21600
    DENIED_CLAIMS_DISPATCH_HANDOFF_TIMEOUT_SECONDS: float = 300.0
    DENIED_CLAIMS_RUNTIME_RECONCILIATION_INTERVAL_SECONDS: float = 30.0
    DENIED_CLAIMS_MAX_CONCURRENT: int = 1
    EXECUTOR_QUEUE_POLL_INTERVAL_SECONDS: float = 1.0
    EXECUTOR_LEASE_TTL_SECONDS: int = 60
    EXECUTOR_HEARTBEAT_INTERVAL_SECONDS: float = 15.0
    EXECUTOR_IDLE_STATE_TTL_SECONDS: int = 3600
    EXECUTOR_SCHEDULER_ENABLED: bool = True
    EXECUTOR_WORKER_ENABLED: bool = True
    EXECUTOR_SWEEP_INTERVAL_MINUTES: int = 10
    EXECUTOR_SWEEP_MISFIRE_GRACE_SECONDS: int = 300


settings = Settings()
