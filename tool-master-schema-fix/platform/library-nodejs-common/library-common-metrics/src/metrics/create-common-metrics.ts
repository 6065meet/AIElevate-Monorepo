import { totalmem } from 'node:os'
import {
  Counter,
  collectDefaultMetrics,
  Gauge,
  Histogram,
  Registry
} from 'prom-client'
import { assertValidMetricPrefix } from '../helpers/metric-name'
import { defaultRouteLabeler, normalizeMetricsPath } from '../helpers/path'
import {
  createCounterBuilder,
  createGaugeBuilder,
  createHistogramBuilder
} from '../lib/metric-builders'
import { createMetricsEndpointMiddleware } from '../middlewares/metrics-endpoint'
import { createRequestMetricsMiddleware } from '../middlewares/request-metrics'
import {
  DEFAULT_GC_DURATION_BUCKETS,
  DEFAULT_REQUEST_DURATION_BUCKETS
} from './default-buckets'
import type {
  CommonMetrics,
  CommonMetricsOptions,
  HttpMetricLabels
} from './types'

/**
 * Creates a fully wired metrics toolkit with registry, middlewares and builders.
 */
export function createCommonMetrics(
  options: CommonMetricsOptions = {}
): CommonMetrics {
  const prefix = options.prefix ?? ''
  assertValidMetricPrefix(prefix)

  const metricsPath = normalizeMetricsPath(options.metricsPath ?? '/metrics')
  const routeLabeler = options.routeLabeler ?? defaultRouteLabeler
  const ignoredRoutes = options.ignoredRoutes ?? [metricsPath]

  const registry = new Registry()
  const defaultLabels: Record<string, string> = {
    ...options.defaultLabels,
    ...(options.appName ? { app: options.appName } : {})
  }

  if (Object.keys(defaultLabels).length > 0) {
    registry.setDefaultLabels(defaultLabels)
  }

  if (options.collectDefaultMetrics ?? true) {
    collectDefaultMetrics({
      register: registry,
      prefix,
      gcDurationBuckets:
        options.gcDurationBuckets ?? DEFAULT_GC_DURATION_BUCKETS
    })
  }

  const httpRequestsTotal = new Counter<HttpMetricLabels>({
    name: `${prefix}http_requests_total`,
    help: 'Total number of HTTP requests',
    labelNames: ['method', 'status', 'route'],
    registers: [registry]
  })

  const httpRequestDurationSeconds = new Histogram<HttpMetricLabels>({
    name: `${prefix}http_request_duration_seconds`,
    help: 'Duration of HTTP requests in seconds',
    labelNames: ['method', 'status', 'route'],
    buckets: options.requestDurationBuckets ?? DEFAULT_REQUEST_DURATION_BUCKETS,
    registers: [registry]
  })

  const httpRequestsInFlight = new Gauge({
    name: `${prefix}http_requests_in_flight`,
    help: 'Current number of in-flight HTTP requests',
    registers: [registry]
  })

  let previousCpuUsage = process.cpuUsage()
  let previousHrtime = process.hrtime.bigint()

  const processMemoryPressureRatio = new Gauge({
    name: `${prefix}process_memory_pressure_ratio`,
    help: 'Node.js heap pressure ratio (heapUsed / heapTotal)',
    registers: [registry],
    collect() {
      const memoryUsage = process.memoryUsage()
      const heapTotal = memoryUsage.heapTotal
      const ratio = heapTotal > 0 ? memoryUsage.heapUsed / heapTotal : 0
      this.set(ratio)
    }
  })

  const processMemoryRssBytes = new Gauge({
    name: `${prefix}process_memory_rss_bytes`,
    help: 'Node.js process resident memory usage in bytes (RSS)',
    registers: [registry],
    collect() {
      const memoryUsage = process.memoryUsage()
      this.set(memoryUsage.rss)
    }
  })

  const processMemorySystemTotalBytes = new Gauge({
    name: `${prefix}process_memory_system_total_bytes`,
    help: 'Total host system memory in bytes',
    registers: [registry],
    collect() {
      this.set(totalmem())
    }
  })

  const processCpuUsageRatio = new Gauge({
    name: `${prefix}process_cpu_usage_ratio`,
    help: 'Process CPU usage ratio since previous metrics scrape',
    registers: [registry],
    collect() {
      const nowHrtime = process.hrtime.bigint()
      const elapsedMicroseconds = Number(nowHrtime - previousHrtime) / 1_000
      const elapsedCpu = process.cpuUsage(previousCpuUsage)
      const usedMicroseconds = elapsedCpu.user + elapsedCpu.system

      const ratio =
        elapsedMicroseconds > 0 ? usedMicroseconds / elapsedMicroseconds : 0

      this.set(Math.max(0, Math.min(1, ratio)))

      previousHrtime = nowHrtime
      previousCpuUsage = process.cpuUsage()
    }
  })

  const appStartTimeSeconds = new Gauge({
    name: `${prefix}app_start_time_seconds`,
    help: 'Process start time since unix epoch in seconds',
    registers: [registry]
  })

  appStartTimeSeconds.set(Math.floor(Date.now() / 1000))

  const createCounter = createCounterBuilder(prefix, registry)
  const createGauge = createGaugeBuilder(prefix, registry)
  const createHistogram = createHistogramBuilder(prefix, registry)

  const metricsEndpointMiddleware = createMetricsEndpointMiddleware(
    registry,
    metricsPath
  )

  const requestMetricsMiddleware = createRequestMetricsMiddleware({
    ignoredRoutes,
    routeLabeler,
    httpRequestsTotal,
    httpRequestDurationSeconds,
    httpRequestsInFlight
  })

  return {
    registry,
    metricsPath,
    metricsEndpointMiddleware,
    requestMetricsMiddleware,
    httpRequestsTotal,
    httpRequestDurationSeconds,
    httpRequestsInFlight,
    processMemoryPressureRatio,
    processMemoryRssBytes,
    processMemorySystemTotalBytes,
    processCpuUsageRatio,
    appStartTimeSeconds,
    createCounter,
    createGauge,
    createHistogram
  }
}
