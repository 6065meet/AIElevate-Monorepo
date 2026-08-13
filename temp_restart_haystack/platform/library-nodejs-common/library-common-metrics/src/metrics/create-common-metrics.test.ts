import { describe, expect, it, vi } from 'vitest'
import { createMockResponse, createRequest } from '../test-helpers/http'
import { createCommonMetrics } from './create-common-metrics'
import { DEFAULT_GC_DURATION_BUCKETS } from './default-buckets'

const collectDefaultMetricsMock = vi.hoisted(() => vi.fn())

vi.mock('prom-client', async importOriginal => {
  const actual = await importOriginal<typeof import('prom-client')>()
  return {
    ...actual,
    collectDefaultMetrics: collectDefaultMetricsMock
  }
})

describe('createCommonMetrics', () => {
  it('throws a clear error when prefix contains invalid characters', () => {
    expect(() =>
      createCommonMetrics({
        collectDefaultMetrics: false,
        prefix: 'service-ux-api-webapp_'
      })
    ).toThrow(/Invalid Prometheus metric prefix/)
  })

  it('records request metrics with low-cardinality route labels', async () => {
    const metrics = createCommonMetrics({ collectDefaultMetrics: false })
    const request = createRequest({
      method: 'GET',
      path: '/claims/123',
      originalUrl: '/claims/123'
    })
    const response = createMockResponse()
    const next = vi.fn()

    metrics.requestMetricsMiddleware(request, response, next)
    response.emit('finish')

    expect(next).toHaveBeenCalledOnce()

    const counterMetric = await metrics.httpRequestsTotal.get()
    const durationMetric = await metrics.httpRequestDurationSeconds.get()
    const inFlightMetric = await metrics.httpRequestsInFlight.get()

    expect(counterMetric.values).toContainEqual(
      expect.objectContaining({
        labels: { method: 'GET', status: '200', route: '/claims' },
        value: 1
      })
    )

    expect(
      durationMetric.values.some(
        value => value.metricName?.endsWith('_count') ?? false
      )
    ).toBe(true)

    expect(inFlightMetric.values[0]?.value ?? 0).toBe(0)
  })

  it('records HTTP 5xx status in httpRequestsTotal labels', async () => {
    const metrics = createCommonMetrics({ collectDefaultMetrics: false })
    const request = createRequest({
      method: 'GET',
      path: '/claims/123',
      originalUrl: '/claims/123'
    })
    const response = createMockResponse()
    response.statusCode = 500

    metrics.requestMetricsMiddleware(request, response, vi.fn())
    response.emit('finish')

    const counterMetric = await metrics.httpRequestsTotal.get()

    expect(counterMetric.values).toContainEqual(
      expect.objectContaining({
        labels: { method: 'GET', status: '500', route: '/claims' },
        value: 1
      })
    )
  })

  it('ignores /metrics in request middleware by default', async () => {
    const metrics = createCommonMetrics({ collectDefaultMetrics: false })
    const request = createRequest({
      method: 'GET',
      path: '/metrics',
      originalUrl: '/metrics'
    })
    const response = createMockResponse()
    const next = vi.fn()

    metrics.requestMetricsMiddleware(request, response, next)
    response.emit('finish')

    expect(next).toHaveBeenCalledOnce()

    const counterMetric = await metrics.httpRequestsTotal.get()
    expect(counterMetric.values).toHaveLength(0)
  })

  it('ignores routes with global regex matcher deterministically', async () => {
    const metrics = createCommonMetrics({
      collectDefaultMetrics: false,
      ignoredRoutes: [/^\/health$/g]
    })
    const firstRequest = createRequest({
      method: 'GET',
      path: '/health',
      originalUrl: '/health'
    })
    const secondRequest = createRequest({
      method: 'GET',
      path: '/health',
      originalUrl: '/health'
    })
    const firstResponse = createMockResponse()
    const secondResponse = createMockResponse()

    metrics.requestMetricsMiddleware(firstRequest, firstResponse, vi.fn())
    firstResponse.emit('finish')

    metrics.requestMetricsMiddleware(secondRequest, secondResponse, vi.fn())
    secondResponse.emit('finish')

    const counterMetric = await metrics.httpRequestsTotal.get()
    expect(counterMetric.values).toHaveLength(0)
  })

  it('serves metrics payload from metrics endpoint middleware', async () => {
    const metrics = createCommonMetrics({ collectDefaultMetrics: false })
    const request = createRequest({
      method: 'GET',
      path: '/metrics',
      originalUrl: '/metrics'
    })
    const response = createMockResponse()
    const next = vi.fn()

    await metrics.metricsEndpointMiddleware(request, response, next)

    expect(next).not.toHaveBeenCalled()
    expect(response.headers['Content-Type']).toBe(metrics.registry.contentType)
    expect(response.body).toContain('# HELP')
  })

  it('forwards gcDurationBuckets to collectDefaultMetrics', () => {
    collectDefaultMetricsMock.mockClear()

    createCommonMetrics({
      collectDefaultMetrics: true,
      gcDurationBuckets: [0.01, 0.1, 1]
    })

    expect(collectDefaultMetricsMock).toHaveBeenCalledWith(
      expect.objectContaining({
        gcDurationBuckets: [0.01, 0.1, 1]
      })
    )
  })

  it('uses default gcDurationBuckets when not explicitly provided', () => {
    collectDefaultMetricsMock.mockClear()

    createCommonMetrics({
      collectDefaultMetrics: true
    })

    expect(collectDefaultMetricsMock).toHaveBeenCalledWith(
      expect.objectContaining({
        gcDurationBuckets: DEFAULT_GC_DURATION_BUCKETS
      })
    )
  })

  it('sets app start time gauge', async () => {
    const metrics = createCommonMetrics({ collectDefaultMetrics: false })
    const appStartMetric = await metrics.appStartTimeSeconds.get()

    expect(appStartMetric.values[0]?.value).toBeGreaterThan(0)
  })

  it('collects absolute process memory gauges', async () => {
    const metrics = createCommonMetrics({ collectDefaultMetrics: false })
    const rssMetric = await metrics.processMemoryRssBytes.get()
    const systemTotalMetric = await metrics.processMemorySystemTotalBytes.get()

    expect(rssMetric.values[0]?.value).toBeGreaterThan(0)
    expect(systemTotalMetric.values[0]?.value).toBeGreaterThan(0)
    expect(systemTotalMetric.values[0]?.value).toBeGreaterThanOrEqual(
      rssMetric.values[0]?.value ?? 0
    )
  })
})
