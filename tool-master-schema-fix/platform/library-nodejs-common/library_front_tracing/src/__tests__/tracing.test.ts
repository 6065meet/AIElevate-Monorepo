import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node'
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-grpc'
import { NodeSDK as OTELNodeSDK } from '@opentelemetry/sdk-node'
import { beforeEach, describe, expect, it, type Mock, vi } from 'vitest'
import {
  getTracingManager,
  initializeTracing,
  resetTracingForTesting,
  shutdownTracing,
  type TracingConfig,
  type TracingLogger,
  TracingManager,
} from '../index' // Mock dependencies

vi.mock('@opentelemetry/sdk-node')
vi.mock('@opentelemetry/exporter-trace-otlp-grpc')
vi.mock('@opentelemetry/auto-instrumentations-node')

// Type the mocked classes
const MockedOTELNodeSDK = OTELNodeSDK as unknown as Mock
const MockedOTLPTraceExporter = OTLPTraceExporter as unknown as Mock
const mockedGetNodeAutoInstrumentations = vi.mocked(getNodeAutoInstrumentations)

describe('@ailevate/library-front-tracing', () => {
  let mockSdkInstance: {
    start: Mock
    shutdown: Mock
  }
  let mockExporterInstance: OTLPTraceExporter
  let mockInstrumentations: unknown[]
  let mockLogger: TracingLogger & {
    info: Mock
    warn: Mock
    error: Mock
  }

  beforeEach(() => {
    // Reset mocks
    vi.clearAllMocks()

    // Mock instances
    mockSdkInstance = {
      start: vi.fn(),
      shutdown: vi.fn(),
    }

    mockExporterInstance = {} as OTLPTraceExporter
    mockInstrumentations = [{ name: 'mock-instrumentation' }]

    // Mock logger
    mockLogger = {
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
    }

    // Mock constructors — must use `function` syntax (not arrows) for vitest 4.x
    // because these are called with `new` in the source code.
    // biome-ignore lint/complexity/useArrowFunction: vitest 4.x requires function syntax for constructor mocks
    MockedOTELNodeSDK.mockImplementation(function () {
      return mockSdkInstance as unknown as OTELNodeSDK
    })
    // biome-ignore lint/complexity/useArrowFunction: vitest 4.x requires function syntax for constructor mocks
    MockedOTLPTraceExporter.mockImplementation(function () {
      return mockExporterInstance
    })
    mockedGetNodeAutoInstrumentations.mockReturnValue(mockInstrumentations as never) // Reset global state
    resetTracingForTesting()
  })

  describe('TracingManager', () => {
    describe('constructor', () => {
      it('should create instance with default values', () => {
        const manager = new TracingManager({})
        const config = manager.getConfig()

        expect(config.serviceName).toBe('unknown-service')
        expect(config.serviceNamespace).toBe('unknown')
        expect(config.deploymentEnvironment).toBe('unknown')
        expect(config.platformName).toBe('unknown')
        expect(config.otelEndpoint).toBeUndefined()
      })

      it('should create instance with custom values', () => {
        const customConfig: TracingConfig = {
          otelEndpoint: 'http://localhost:4317',
          serviceName: 'test-service',
          serviceNamespace: 'test-namespace',
          deploymentEnvironment: 'production',
          platformName: 'kubernetes',
          logger: mockLogger,
        }

        const manager = new TracingManager(customConfig)
        const config = manager.getConfig()

        expect(config.serviceName).toBe('test-service')
        expect(config.serviceNamespace).toBe('test-namespace')
        expect(config.deploymentEnvironment).toBe('production')
        expect(config.platformName).toBe('kubernetes')
        expect(config.otelEndpoint).toBe('http://localhost:4317')
        expect(config.logger).toBe(mockLogger)
      })
    })

    describe('initialize', () => {
      it('should warn and return false when otelEndpoint is not set', async () => {
        const manager = new TracingManager({ logger: mockLogger })
        const result = await manager.initialize()

        expect(result).toBe(false)
        expect(mockLogger.warn).toHaveBeenCalledWith({
          message:
            'OTEL_EXPORTER_OTLP_ENDPOINT not found in environment, skipping tracing initialization',
          requestId: 'tracing-init',
          metadata: {
            component: 'tracing',
            action: 'initialize',
            reason: 'missing_endpoint',
            serviceName: 'unknown-service',
            serviceNamespace: 'unknown',
          },
        })
        expect(MockedOTELNodeSDK).not.toHaveBeenCalled()
      })

      it('should initialize tracing successfully when otelEndpoint is set', async () => {
        const manager = new TracingManager({
          otelEndpoint: 'http://localhost:4317',
          serviceName: 'test-service',
          serviceNamespace: 'test-namespace',
          logger: mockLogger,
        })

        const result = await manager.initialize()

        expect(result).toBe(true)
        expect(MockedOTLPTraceExporter).toHaveBeenCalledWith({
          url: 'http://localhost:4317',
        })
        expect(mockedGetNodeAutoInstrumentations).toHaveBeenCalled()
        expect(MockedOTELNodeSDK).toHaveBeenCalledWith({
          traceExporter: mockExporterInstance,
          resource: expect.any(Object),
          instrumentations: mockInstrumentations,
        })
        expect(mockSdkInstance.start).toHaveBeenCalled()
        expect(mockLogger.info).toHaveBeenCalledWith({
          message: 'Tracing initialized successfully',
          requestId: 'tracing-init',
          metadata: {
            component: 'tracing',
            action: 'initialize',
            status: 'success',
            serviceName: 'test-service',
            serviceNamespace: 'test-namespace',
            endpoint: 'http://localhost:4317',
          },
        })
        expect(manager.isActive()).toBe(true)
      })

      it('should handle initialization errors', async () => {
        const manager = new TracingManager({
          otelEndpoint: 'http://localhost:4317',
          logger: mockLogger,
        })

        const mockError = new Error('Initialization failed')
        mockSdkInstance.start.mockImplementation(() => {
          throw mockError
        })

        const result = await manager.initialize()

        expect(result).toBe(false)
        expect(mockLogger.error).toHaveBeenCalledWith({
          message: 'Tracing initialization failed',
          requestId: 'tracing-init',
          metadata: {
            component: 'tracing',
            action: 'initialize',
            status: 'failed',
            error: 'Initialization failed',
            otelEndpoint: 'http://localhost:4317',
            serviceName: 'unknown-service',
            serviceNamespace: 'unknown',
          },
        })
        expect(manager.isActive()).toBe(false)
      })
    })

    describe('shutdown', () => {
      it('should do nothing when SDK is not initialized', async () => {
        const manager = new TracingManager({ logger: mockLogger })
        await manager.shutdown()

        expect(mockLogger.info).not.toHaveBeenCalled()
        expect(mockLogger.error).not.toHaveBeenCalled()
      })

      it('should shutdown tracing successfully when SDK is initialized', async () => {
        const manager = new TracingManager({
          otelEndpoint: 'http://localhost:4317',
          logger: mockLogger,
        })

        mockSdkInstance.shutdown.mockResolvedValue(undefined)

        await manager.initialize()
        await manager.shutdown()

        expect(mockSdkInstance.shutdown).toHaveBeenCalled()
        expect(mockLogger.info).toHaveBeenCalledWith({
          message: 'Tracing shutdown successfully',
          requestId: 'tracing-shutdown',
          metadata: {
            component: 'tracing',
            action: 'shutdown',
            status: 'success',
          },
        })
        expect(manager.isActive()).toBe(false)
      })

      it('should handle shutdown errors', async () => {
        const manager = new TracingManager({
          otelEndpoint: 'http://localhost:4317',
          logger: mockLogger,
        })

        const mockError = new Error('Shutdown failed')
        mockSdkInstance.shutdown.mockRejectedValue(mockError)

        await manager.initialize()
        await manager.shutdown()

        expect(mockLogger.error).toHaveBeenCalledWith({
          message: 'Tracing shutdown failed',
          requestId: 'tracing-shutdown',
          metadata: {
            component: 'tracing',
            action: 'shutdown',
            status: 'failed',
            error: 'Shutdown failed',
            serviceName: 'unknown-service',
            serviceNamespace: 'unknown',
          },
        })
      })
    })
  })

  describe('Global functions', () => {
    describe('initializeTracing', () => {
      it('should initialize global tracing manager', async () => {
        const config: TracingConfig = {
          otelEndpoint: 'http://localhost:4317',
          serviceName: 'global-test-service',
        }

        const result = await initializeTracing(config)

        expect(result).toBe(true)
        expect(getTracingManager()).not.toBeNull()
        expect(getTracingManager()?.isActive()).toBe(true)
      })
    })

    describe('shutdownTracing', () => {
      it('should shutdown global tracing manager', async () => {
        await initializeTracing({
          otelEndpoint: 'http://localhost:4317',
        })

        mockSdkInstance.shutdown.mockResolvedValue(undefined)
        await shutdownTracing()

        expect(mockSdkInstance.shutdown).toHaveBeenCalled()
      })

      it('should handle null global manager', async () => {
        resetTracingForTesting()
        await shutdownTracing() // Should not throw
      })
    })

    describe('resetTracingForTesting', () => {
      it('should reset global state', async () => {
        await initializeTracing({
          otelEndpoint: 'http://localhost:4317',
        })

        expect(getTracingManager()).not.toBeNull()

        resetTracingForTesting()

        expect(getTracingManager()).toBeNull()
      })
    })
  })
})
