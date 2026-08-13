import client from 'prom-client'
import { CommonMetrics } from '../index'

// Mock the collectDefaultMetrics function
jest.mock('prom-client', () => {
  const actual = jest.requireActual('prom-client')
  return {
    ...actual,
    collectDefaultMetrics: jest.fn()
  }
})

describe('CommonMetrics Class', () => {
  let commonMetrics: CommonMetrics
  let mockRegistry: client.Registry

  beforeEach(() => {
    mockRegistry = new client.Registry()
    commonMetrics = new CommonMetrics(mockRegistry)
  })

  afterEach(() => {
    mockRegistry.clear()
  })

  describe('Constructor', () => {
    it('should initialize with default registry when none provided', () => {
      const defaultFrontMetrics = new CommonMetrics()

      expect(defaultFrontMetrics).toBeInstanceOf(CommonMetrics)
      expect(defaultFrontMetrics['registry']).toBeInstanceOf(client.Registry)
    })

    it('should initialize with provided registry', () => {
      const customRegistry = new client.Registry()
      const customFrontMetrics = new CommonMetrics(customRegistry)

      expect(customFrontMetrics['registry']).toBe(customRegistry)
    })

    it('should call collectDefaultMetrics with the registry', () => {
      const collectDefaultMetricsSpy = jest.mocked(client.collectDefaultMetrics)

      // Clear any existing metrics first
      mockRegistry.clear()

      new CommonMetrics(mockRegistry)

      expect(collectDefaultMetricsSpy).toHaveBeenCalledWith({
        register: mockRegistry
      })
    })

    it('should register all metrics with the provided registry', async () => {
      const registryMetrics = await mockRegistry.metrics()

      // Check that all expected metrics are registered
      expect(registryMetrics).toContain('server_http_requests_total')
      expect(registryMetrics).toContain('server_http_request_duration_seconds')
      expect(registryMetrics).toContain(
        'server_http_request_validation_errors_total'
      )
      expect(registryMetrics).toContain(
        'server_http_response_validation_errors_total'
      )
      expect(registryMetrics).toContain('client_http_requests_total')
      expect(registryMetrics).toContain('client_http_request_duration_seconds')
      expect(registryMetrics).toContain(
        'client_http_request_validation_errors_total'
      )
      expect(registryMetrics).toContain(
        'client_http_response_validation_errors_total'
      )
    })
  })

  describe('Registry Access', () => {
    it('should provide access to the internal registry', () => {
      const registry = commonMetrics['registry']

      expect(registry).toBeInstanceOf(client.Registry)
      expect(registry).toBe(mockRegistry)
    })

    it('should allow metrics to be collected from the registry', async () => {
      const metrics = await commonMetrics['registry'].metrics()

      expect(typeof metrics).toBe('string')
      expect(metrics).toContain('# HELP')
      expect(metrics).toContain('# TYPE')
    })
  })
})
