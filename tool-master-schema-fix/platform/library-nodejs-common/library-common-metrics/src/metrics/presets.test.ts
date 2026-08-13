import { describe, expect, it } from 'vitest'
import { createRequest } from '../test-helpers/http'
import { DEFAULT_REQUEST_DURATION_BUCKETS } from './default-buckets'
import {
  bffRouteLabeler,
  createBffMetricsOptions,
  createDefaultIgnoredRoutes
} from './presets'

describe('metrics presets', () => {
  it('builds default ignored routes with custom metrics path', () => {
    const ignoredRoutes = createDefaultIgnoredRoutes('/custom-metrics')

    expect(ignoredRoutes).toContain('/custom-metrics')
    expect(ignoredRoutes).toContain('/favicon.ico')
    expect(ignoredRoutes).toContain('/health')
  })

  it('normalizes BFF route labels by skipping api/version segments', () => {
    const request = createRequest({ originalUrl: '/api/v1/claims/123' })

    expect(bffRouteLabeler(request)).toBe('/claims')
  })

  it('creates BFF options with defaults and preserves overrides', () => {
    const options = createBffMetricsOptions({
      appName: 'svc',
      ignoredRoutes: ['/internal/metrics']
    })

    expect(options.routeLabeler).toBeDefined()
    expect(options.metricsPath).toBe('/metrics')
    expect(options.ignoredRoutes).toEqual(
      expect.arrayContaining(['/metrics', '/health', '/internal/metrics'])
    )
    expect(options.requestDurationBuckets).toEqual(
      DEFAULT_REQUEST_DURATION_BUCKETS
    )
    expect(options.collectDefaultMetrics).toBe(false)
  })

  it('keeps custom requestDurationBuckets override', () => {
    const options = createBffMetricsOptions({
      requestDurationBuckets: [0.1, 0.5, 1]
    })

    expect(options.requestDurationBuckets).toEqual([0.1, 0.5, 1])
  })

  it('keeps collectDefaultMetrics override when explicitly enabled', () => {
    const options = createBffMetricsOptions({
      collectDefaultMetrics: true
    })

    expect(options.collectDefaultMetrics).toBe(true)
  })
})
