/**
 * Default request duration buckets optimized for BFF/API percentile tracking.
 */
export const DEFAULT_REQUEST_DURATION_BUCKETS = [
  0.1, 0.3, 0.5, 1, 3, 5, 7.5, 10
]

/**
 * Default GC duration buckets aligned with prom-client defaults.
 */
export const DEFAULT_GC_DURATION_BUCKETS = [0.001, 0.01, 0.1, 1, 2, 5]
