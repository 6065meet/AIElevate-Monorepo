"""Application configuration settings using Pydantic."""

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Configuration settings for the application."""

    SERVICE_NAME: str = "service-ai-workflow"
    # Path where CSV files are stored for chargemaster pipelines
    CSV_FILES_VOLUME_PATH: str = "/usr/src/service-ai-workflow/files"

    DATA_SERVICE_URL: str | None = "http://localhost:8001"
    RELATIONAL_DATA_SERVICE_URL: str = "http://localhost:8002"
    CONNECTIONS_SERVICE_URL: str | None = "http://localhost:8003"
    MCP_SERVER_URL: str | None = "http://localhost:8007/mcp"
    LLM_SERVICE_URL: str | None = "http://localhost:8006"
    CLAIM_SERVICE_URL: str | None = "http://localhost:8002"
    CHAT_OPENAI_API_KEY: str | None = "not-used"
    GPT_MODEL_NAME: str | None = "inclusionAI/Qwen3-32B-AWorld"
    STANDARD_CHARGE_INDEX: str = "contract_standard_charges"
    STANDARD_CHARGE_BATCH_SIZE: int = 5
    TRUEPAY_STANDARD_CHARGE_FETCH_SIZE: int = 1000
    CONTRACTS_INDEX: str = "truepay_contracts"
    TRUEPAY_PAYERS_INDEX: str = "truepay_payers"
    TRUEPAY_MODIFIERS_INDEX: str = "contract_modifiers"
    TRUEPAY_CONTRACT_PROVISIONS_INDEX: str = "contract_provisions"
    TRUEPAY_CONTRACT_PROVISIONS_FETCH_SIZE: int = 50
    ICD10_STORAGE_PATH: str = "/usr/src/service-ai-workflow/data/icd10"
    CDC_RELEASE_URL: str = (
        "https://ftp.cdc.gov/pub/Health_Statistics/NCHS/Publications/"
        "ICD10CM/{fiscal_year}/"
    )
    CMS_COVERAGE_STALE_AFTER_DAYS: int = 30
    ICD10_CODES_BATCH_SIZE: int = 1000
    ICD10_NOTES_BATCH_SIZE: int = 1000
    ICD10_RULES_BATCH_SIZE: int = 1000
    ICD10_STALE_AFTER_DAYS: int = 90
    AILEVATE_CUSTOMER_ENVIRONMENT: str = "dev-env"
    FEATURE_FLAG_SERVICE_URL: str | None = "http://localhost:8000"
    RUN_BY_TIMESTAMP: str = "2025-06-01 00:00:00.000"

    # LLM retry configuration
    # Timeout for LLM requests in seconds (base timeout, doubles on retries)
    LLM_TIMEOUT: int = 300
    # Max retry attempts (does not include initial request)
    LLM_MAX_RETRIES: int = 2
    # Wait time between retries increases exponentially (doubles each time)
    LLM_RETRY_WAIT_START: int = 10
    LLM_RETRY_WAIT_MULTIPLIER: int = 2
    # Maximum wait time between retries (in seconds)
    LLM_RETRY_MAX_WAIT: int = 60
    # Max number of denied service-line coroutines that can run in parallel
    # *within a single claim*. Each concurrent service line makes its own LLM
    # call, so total simultaneous LLM calls = MAX_CONCURRENT_CLAIMS × this value.
    SERVICE_LINE_AGENT_MAX_CONCURRENCY: int = 2

    # Interrupt controller configuration
    # Ownership lease TTL in seconds (how long before lease expires)
    INTERRUPT_LEASE_TTL: int = 60
    # Heartbeat renewal interval in seconds (should be << LEASE_TTL)
    INTERRUPT_HEARTBEAT_INTERVAL: int = 15
    # TTL for interrupt signal keys in seconds (prevents orphaned signals)
    INTERRUPT_SIGNAL_TTL: int = 300
    EXECUTION_RUNTIME_REDIS_KEY_PREFIX: str = "execution-runtime"
    DENIED_CLAIMS_PIPELINE_SLUG: str = "denied-claims"
    DENIED_CLAIMS_RUNTIME_TTL_SECONDS: int = 21600
    DENIED_CLAIMS_RUNTIME_HEARTBEAT_INTERVAL_SECONDS: int = 30
    ATHENA_CLAIMS_PAGE_LIMIT: int = 5000
    # Flush the Redis step buffer to Elasticsearch every N completed Haystack nodes.
    # Lower values improve observability at the cost of more ES write traffic.
    EXECUTION_STEP_BATCH_SIZE: int = 25
    # Also flush the step buffer if this many seconds have elapsed since the last
    # flush, regardless of step count. Ensures progress is visible on slow pipelines.
    EXECUTION_STEP_FLUSH_INTERVAL_SECONDS: int = 30
    # Redis TTL for the per-execution step-buffer list key (seconds).
    # Should be >= EXECUTION_RUNNING_TTL_SECONDS so buffered steps are never
    # evicted before the pipeline finishes writing them.
    EXECUTION_STEP_BUFFER_TTL_SECONDS: int = 21600
    # Redis TTL for the per-organization workflow running-state sentinel.
    # This legacy key is still used by observability helpers and older runtime
    # paths even though denied-claims admission now relies on the shared
    # executor/workflow runtime coordinator.
    EXECUTION_RUNNING_TTL_SECONDS: int = 21600
    # Flush the Redis timing buffer every N timing-bearing execution-step docs.
    COMPONENT_TIMING_BATCH_SIZE: int = 25
    # Also flush the timing buffer if this many seconds have elapsed since the
    # last flush, regardless of sample count.
    COMPONENT_TIMING_FLUSH_INTERVAL_SECONDS: int = 30
    # Redis TTL for the buffered timing-step list key.
    COMPONENT_TIMING_BUFFER_TTL_SECONDS: int = 21600
    # Minimum elapsed time (seconds) between writes to the Elasticsearch execution
    # document. Debounces high-frequency node completions to reduce ES pressure
    # on long multi-hundred-step pipelines.
    EXECUTION_UPDATE_MIN_INTERVAL_SECONDS: int = 10
    # Also write the execution document if at least this many new nodes have
    # completed since the last write, even if the time threshold hasn't elapsed.
    EXECUTION_UPDATE_MIN_NODE_DELTA: int = 10

    # Redis configuration for interrupt controller
    REDIS_URL: str = "redis://localhost:6379"
    REDIS_DB: int = 0
    REDIS_USER: str | None = None
    REDIS_PASSWORD: str | None = None
    # Backward-compatible alias; prefer REDIS_PASSWORD.
    REDIS_PASS: str | None = None

    # ---------------------------------------------------------------------------
    # Concurrency controls
    # ---------------------------------------------------------------------------
    # These three settings form a two-level asyncio semaphore model:
    #
    #   MAX_CONCURRENT_PIPELINES          (outermost — registry.py)
    #     └─ MAX_CONCURRENT_CLAIMS        (mid — phase2.py semaphore)
    #          └─ SERVICE_LINE_AGENT_MAX_CONCURRENCY  (innermost — per claim)
    #
    # The chunk_size fed to asyncio.gather in phase2 is derived automatically as
    #   max(MAX_CONCURRENT_CLAIMS × 5, 10)
    # to keep all semaphore slots busy with queued work.
    #
    # Total simultaneous LLM calls at steady state:
    #   MAX_CONCURRENT_CLAIMS × SERVICE_LINE_AGENT_MAX_CONCURRENCY
    #
    # With a single uvicorn replica, asyncio.Semaphore is process-local and
    # authoritative — no external coordination is required.

    # Number of full pipeline runs that may execute simultaneously in this process.
    # With replicas=1 in Kubernetes this is effectively a global cap. Excess
    # requests queue in the asyncio event loop rather than being rejected.
    MAX_CONCURRENT_PIPELINES: int = 1
    # Number of individual claims processed concurrently within a single pipeline
    # run (phase 2). This value is the semaphore limit passed to run_phase2();
    # changing it is the primary throughput lever for claim processing benchmarks.
    MAX_CONCURRENT_CLAIMS: int = 1
    # Maximum cumulative claim failures allowed during denied-claims remediation
    # phase 2 before the pipeline interrupts itself to avoid grinding through a
    # large backlog when a shared dependency is broken.
    PIPELINE_MAX_FAILURES: int = 25

    # Enable debug mode (Haystack logging, etc.)
    DEBUG: bool = False

    model_config = {"env_file": ".env"}


settings = Settings()
