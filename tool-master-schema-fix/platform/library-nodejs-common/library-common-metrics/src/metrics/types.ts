import type { Request, RequestHandler } from 'express'
import type { Counter, Gauge, Histogram, Registry } from 'prom-client'

/**
 * Standard low-cardinality labels used by built-in HTTP metrics.
 */
export type HttpMetricLabels = 'method' | 'status' | 'route'

/**
 * Configuration options for creating the common metrics toolkit.
 */
export interface CommonMetricsOptions {
  /** Service name exposed as default `app` label. */
  appName?: string
  /** Prefix applied to all metric names in this registry. */
  prefix?: string
  /** Endpoint path used by the metrics exposition middleware. */
  metricsPath?: string
  /** Enables default Node.js process/runtime metrics collection. */
  collectDefaultMetrics?: boolean
  /** Histogram bucket boundaries for `nodejs_gc_duration_seconds` default metric. */
  gcDurationBuckets?: number[]
  /** Histogram bucket boundaries for built-in HTTP duration metric. */
  requestDurationBuckets?: number[]
  /** Route matchers excluded from request metrics collection. */
  ignoredRoutes?: Array<string | RegExp>
  /** Strategy used to generate normalized route labels. */
  routeLabeler?: (request: Request) => string
  /** Labels automatically attached to every metric in the registry. */
  defaultLabels?: Record<string, string>
}

/**
 * Fully wired metrics toolkit exposed by `createCommonMetrics`.
 */
export interface CommonMetrics {
  /** Prometheus registry that owns all created metrics. */
  registry: Registry
  /** Normalized path handled by `metricsEndpointMiddleware`. */
  metricsPath: string
  /** Express middleware that serves metrics payload on the configured path. */
  metricsEndpointMiddleware: RequestHandler
  /** Express middleware that records request counters and durations. */
  requestMetricsMiddleware: RequestHandler
  /** Built-in counter for total HTTP requests. */
  httpRequestsTotal: Counter<HttpMetricLabels>
  /** Built-in histogram for HTTP request durations in seconds. */
  httpRequestDurationSeconds: Histogram<HttpMetricLabels>
  /** Built-in gauge for currently in-flight HTTP requests. */
  httpRequestsInFlight: Gauge
  /** Built-in gauge of Node heap pressure ratio (`heapUsed / heapTotal`). */
  processMemoryPressureRatio: Gauge
  /** Built-in gauge of process RSS (resident set size) memory in bytes. */
  processMemoryRssBytes: Gauge
  /** Built-in gauge of total host memory in bytes. */
  processMemorySystemTotalBytes: Gauge
  /** Built-in gauge of process CPU usage ratio sampled on scrape. */
  processCpuUsageRatio: Gauge
  /** Built-in gauge set to process startup epoch seconds (restart marker). */
  appStartTimeSeconds: Gauge
  /** Factory for creating custom counters in the same registry/prefix. */
  createCounter: <TLabels extends string = never>(options: {
    name: string
    help: string
    labelNames?: TLabels[]
  }) => Counter<TLabels>
  /** Factory for creating custom gauges in the same registry/prefix. */
  createGauge: <TLabels extends string = never>(options: {
    name: string
    help: string
    labelNames?: TLabels[]
  }) => Gauge<TLabels>
  /** Factory for creating custom histograms in the same registry/prefix. */
  createHistogram: <TLabels extends string = never>(options: {
    name: string
    help: string
    labelNames?: TLabels[]
    buckets?: number[]
  }) => Histogram<TLabels>
}
