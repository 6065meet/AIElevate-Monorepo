"""Cache model objects for settings and instrumentation."""

from dataclasses import dataclass


@dataclass(frozen=True, slots=True)
class CacheSettings:
    """Settings that control cache behavior.

    Attributes:
        require_ttl: Whether write operations must include a TTL.
        max_ttl_s: Optional upper bound for effective TTL.
        fail_open_reads: Whether read failures should return cache misses.
        fail_open_writes: Whether write failures should return False.
        ttl_jitter_ratio: Ratio used to reduce TTL randomly and spread expiries.
        enable_stampede_protection: Enables lock-based stampede mitigation.
        stampede_lock_ttl_s: Lock TTL used during get-or-set operations.
        stampede_wait_s: Max wait when another worker is computing a value.
        stampede_wait_interval_s: Polling interval while waiting for cache fill.

    """

    require_ttl: bool = True
    max_ttl_s: int | None = 2_592_000
    fail_open_reads: bool = True
    fail_open_writes: bool = True
    ttl_jitter_ratio: float = 0.05
    enable_stampede_protection: bool = True
    stampede_lock_ttl_s: int = 10
    stampede_wait_s: float = 0.15
    stampede_wait_interval_s: float = 0.01


@dataclass(frozen=True, slots=True)
class CacheEvent:
    """Instrumentation payload emitted by cache operations.

    Attributes:
        operation: Operation name, such as `get_json` or `set_bytes`.
        duration_ms: Operation runtime in milliseconds.
        key: Truncated key used for safe diagnostics.
        hit: Cache hit/miss indicator when relevant.
        exception_type: Optional exception class name for failed calls.

    """

    operation: str
    duration_ms: float
    key: str
    hit: bool | None = None
    exception_type: str | None = None
