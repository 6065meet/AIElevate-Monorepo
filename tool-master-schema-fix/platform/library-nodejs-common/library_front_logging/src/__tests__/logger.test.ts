import { randomUUID } from 'node:crypto'
import { Writable } from 'node:stream'
import { trace } from '@opentelemetry/api'
import type pino from 'pino'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import {
  createHttpLoggerOptions,
  LoggerFactory,
  withRequestId
} from '../logger'

// Mock randomUUID for tests
vi.mock('node:crypto', async () => {
  const crypto =
    await vi.importActual<typeof import('node:crypto')>('node:crypto')

  return {
    ...crypto,
    randomUUID: vi.fn(() => 'mocked-uuid-value')
  }
})

describe('LoggerFactory', () => {
  // Create a custom writable stream to capture logs
  let logs: string[] = []
  let testLogger: pino.Logger
  let testLoggerFactory: LoggerFactory

  beforeEach(() => {
    // Reset the logs array
    logs = []

    // Create a writable stream that captures logs
    const testStream = new Writable({
      write(chunk, _encoding, callback) {
        logs.push(chunk.toString())
        callback()
      }
    })

    testLoggerFactory = new LoggerFactory({
      serviceName: 'test-service',
      nodeEnv: 'test',
      destination: testStream
    })

    testLogger = testLoggerFactory.create()
  })

  test('should create logger with service name', () => {
    testLogger.info('Test message')

    const logEntry = logs[logs.length - 1]
    expect(logEntry).toBeDefined()

    const parsedLog = JSON.parse(logEntry)
    expect(parsedLog.service).toBe('test-service')
    expect(parsedLog.message).toBe('Test message')
  })

  test('should redact sensitive information', () => {
    // Create a sample object with sensitive information that should be redacted
    const sensitiveData = {
      req: {
        headers: {
          authorization: 'Bearer token123'
        }
      },
      metadata: {
        microsoft: {
          clientSecret: 'super-secret-key'
        },
        session: {
          secret: 'session-secret-key'
        },
        sendGrid: {
          apiKey: 'sendgrid-api-key'
        },
        entra: {
          clientSecret: 'entra-client-secret'
        },
        user: {
          name: 'John Doe', // This should NOT be redacted
          email: 'john@example.com' // This should NOT be redacted
        }
      }
    }

    // Log the object with sensitive data
    testLogger.info(sensitiveData, 'Test log with sensitive data')

    // Get the last log entry
    const logEntry = logs[logs.length - 1]
    expect(logEntry).toBeDefined()

    // LoggerFactory should not be operating in 'local' nodeEnv in this test
    expect(testLoggerFactory.isLocal).toBeFalsy()

    // Parse the JSON log entry
    const parsedLog = JSON.parse(logEntry)

    // Check that sensitive values are redacted
    expect(parsedLog.req.headers.authorization).toBe('********')
    expect(parsedLog.metadata.microsoft.clientSecret).toBe('********')
    expect(parsedLog.metadata.session.secret).toBe('********')
    expect(parsedLog.metadata.sendGrid.apiKey).toBe('********')
    expect(parsedLog.metadata.entra.clientSecret).toBe('********')

    // Check that non-sensitive values are NOT redacted
    expect(parsedLog.metadata.user.name).toBe('John Doe')
    expect(parsedLog.metadata.user.email).toBe('john@example.com')

    // Check that the log level is uppercase as per our formatter
    expect(parsedLog.level).toBe('INFO')

    // Check that other required fields are present
    expect(parsedLog.timestamp).toBeDefined()
    expect(parsedLog.service).toBe('test-service')
    expect(parsedLog.message).toBe('Test log with sensitive data')
  })

  test('should redact additional custom paths', () => {
    const logs: string[] = []
    const testStream = new Writable({
      write(chunk, _encoding, callback) {
        logs.push(chunk.toString())
        callback()
      }
    })

    const customLoggerFactory = new LoggerFactory({
      serviceName: 'test-service',
      nodeEnv: 'test',
      destination: testStream,
      additionalRedactionPaths: ['customSecret.apiKey', 'customAuth.token']
    })

    const customLogger = customLoggerFactory.create()

    const sensitiveData = {
      customSecret: {
        apiKey: 'custom-secret-key'
      },
      customAuth: {
        token: 'custom-auth-token'
      },
      safeData: {
        value: 'not-secret'
      }
    }

    customLogger.info(sensitiveData, 'Test with custom redaction')

    const logEntry = logs[logs.length - 1]
    const parsedLog = JSON.parse(logEntry)

    expect(parsedLog.customSecret.apiKey).toBe('********')
    expect(parsedLog.customAuth.token).toBe('********')
    expect(parsedLog.safeData.value).toBe('not-secret')
  })

  test('should configure transport for pretty printing when in local environment', () => {
    const localLoggerFactory = new LoggerFactory({
      serviceName: 'test-local-logger',
      nodeEnv: 'local'
    })

    // Get logger options using the private method (accessing via any)
    const loggerOptions = (localLoggerFactory as any).getLoggerOptions()

    // Assert that the transport is configured for pretty printing
    expect(loggerOptions.transport).toBeDefined()
    expect(loggerOptions.transport.target).toBe('pino-pretty')
    expect(loggerOptions.transport.options).toEqual({
      colorize: true,
      translateTime: 'SYS:standard',
      ignore: 'pid,hostname'
    })

    expect(localLoggerFactory.isLocal).toBeTruthy()
  })

  test('should configure transport for pretty printing when in development environment', () => {
    const devLoggerFactory = new LoggerFactory({
      serviceName: 'test-dev-logger',
      nodeEnv: 'development'
    })

    // Get logger options using the private method (accessing via any)
    const loggerOptions = (devLoggerFactory as any).getLoggerOptions()

    // Assert that the transport is configured for pretty printing
    expect(loggerOptions.transport).toBeDefined()
    expect(loggerOptions.transport.target).toBe('pino-pretty')
    expect(devLoggerFactory.isLocal).toBeTruthy()
  })

  test('should not configure transport for pretty printing when not in local/development environment', () => {
    const prodLoggerFactory = new LoggerFactory({
      serviceName: 'test-prod-logger',
      nodeEnv: 'production'
    })

    // Get logger options using the private method (accessing via any)
    const loggerOptions = (prodLoggerFactory as any).getLoggerOptions()

    // Assert that the transport is not configured for pretty printing
    expect(loggerOptions.transport).toBeUndefined()
    expect(prodLoggerFactory.isLocal).toBeFalsy()
  })

  test('should use default nodeEnv when not provided', () => {
    const defaultLoggerFactory = new LoggerFactory({
      serviceName: 'test-default-logger'
    })

    expect(defaultLoggerFactory.nodeEnv).toBe('production')
    expect(defaultLoggerFactory.isLocal).toBeFalsy()
  })
})

describe('createHttpLoggerOptions', () => {
  let mockLogger: pino.Logger

  beforeEach(() => {
    mockLogger = {} as pino.Logger
    vi.clearAllMocks()
  })

  test('should use existing x-request-id header if present', () => {
    const httpLoggerOptions = createHttpLoggerOptions(mockLogger)
    const { genReqId } = httpLoggerOptions

    // Create a mock request with an existing x-request-id header
    const mockReq = {
      headers: {
        'x-request-id': 'existing-request-id'
      }
    } as any

    // Create a mock response
    const mockRes = {
      setHeader: vi.fn()
    } as any

    // Call the genReqId function
    const requestId = genReqId(mockReq, mockRes)

    // Assert that the existing request ID was returned
    expect(requestId).toBe('existing-request-id')

    // Verify that setHeader was not called
    expect(mockRes.setHeader).not.toHaveBeenCalled()
  })

  test('should generate a new UUID if no x-request-id header is present', () => {
    const httpLoggerOptions = createHttpLoggerOptions(mockLogger)
    const { genReqId } = httpLoggerOptions

    // Create a mock request without an x-request-id header
    const mockReq = {
      headers: {}
    } as any

    // Create a mock response
    const mockRes = {
      setHeader: vi.fn()
    } as any

    // Call the genReqId function
    const requestId = genReqId(mockReq, mockRes)

    // Assert that a new UUID was generated and returned
    expect(requestId).toBe('mocked-uuid-value')

    // Verify that setHeader was called with the correct arguments
    expect(mockRes.setHeader).toHaveBeenCalledWith(
      'X-Request-Id',
      'mocked-uuid-value'
    )
    expect(randomUUID).toHaveBeenCalled()
  })

  test('should include the base logger in options', () => {
    const httpLoggerOptions = createHttpLoggerOptions(mockLogger)

    expect(httpLoggerOptions.logger).toBe(mockLogger)
  })
})

// Test for withRequestId function
describe('withRequestId', () => {
  test('should add requestId to child logger', () => {
    // Create a mock logger
    const mockBaseLogger = {
      child: vi.fn().mockReturnValue('childLogger')
    }

    // Call withRequestId
    const result = withRequestId(mockBaseLogger as any, 'test-request-id')

    // Verify child was called with the correct object
    expect(mockBaseLogger.child).toHaveBeenCalledWith({
      requestId: 'test-request-id'
    })

    // Verify the result is the child logger
    expect(result).toBe('childLogger')
  })
})

// Test for OpenTelemetry integration
describe('OpenTelemetry Integration', () => {
  let logs: string[] = []
  let testLogger: pino.Logger
  let testLoggerFactory: LoggerFactory

  beforeEach(() => {
    // Reset the logs array
    logs = []

    // Create a writable stream that captures logs
    const testStream = new Writable({
      write(chunk, _encoding, callback) {
        logs.push(chunk.toString())
        callback()
      }
    })

    testLoggerFactory = new LoggerFactory({
      serviceName: 'test-otel-service',
      nodeEnv: 'test',
      destination: testStream
    })

    testLogger = testLoggerFactory.create()
  })

  test('should include trace_id and span_id when active span exists', () => {
    // Create a mock span with trace and span IDs
    const mockSpanContext = {
      traceId: '12345678901234567890123456789012',
      spanId: '1234567890123456',
      traceFlags: 1,
      isRemote: false
    }

    const mockSpan = {
      spanContext: () => mockSpanContext,
      isRecording: () => true,
      setAttribute: vi.fn(),
      setAttributes: vi.fn(),
      addEvent: vi.fn(),
      setStatus: vi.fn(),
      updateName: vi.fn(),
      end: vi.fn(),
      recordException: vi.fn()
    }

    // Mock the trace.getActiveSpan to return our mock span
    vi.spyOn(trace, 'getActiveSpan').mockReturnValue(mockSpan as any)

    // Log a message
    testLogger.info('Test message with OTEL context')

    // Get the last log entry
    const logEntry = logs[logs.length - 1]
    expect(logEntry).toBeDefined()

    // Parse the JSON log entry
    const parsedLog = JSON.parse(logEntry)

    // Check that OTEL context is included
    expect(parsedLog.trace_id).toBe('12345678901234567890123456789012')
    expect(parsedLog.span_id).toBe('1234567890123456')
    expect(parsedLog.service).toBe('test-otel-service')
    expect(parsedLog.message).toBe('Test message with OTEL context')

    // Restore the original implementation
    vi.restoreAllMocks()
  })

  test('should not include trace_id and span_id when no active span exists', () => {
    // Mock the trace.getActiveSpan to return null
    vi.spyOn(trace, 'getActiveSpan').mockReturnValue(undefined)

    // Log a message
    testLogger.info('Test message without OTEL context')

    // Get the last log entry
    const logEntry = logs[logs.length - 1]
    expect(logEntry).toBeDefined()

    // Parse the JSON log entry
    const parsedLog = JSON.parse(logEntry)

    // Check that OTEL context is not included
    expect(parsedLog.trace_id).toBeUndefined()
    expect(parsedLog.span_id).toBeUndefined()
    expect(parsedLog.service).toBe('test-otel-service')
    expect(parsedLog.message).toBe('Test message without OTEL context')

    // Restore the original implementation
    vi.restoreAllMocks()
  })

  test('should not include trace_id and span_id when span context has invalid IDs', () => {
    // Create a mock span with invalid trace and span IDs (all zeros)
    const mockSpanContext = {
      traceId: '00000000000000000000000000000000',
      spanId: '0000000000000000',
      traceFlags: 1,
      isRemote: false
    }

    const mockSpan = {
      spanContext: () => mockSpanContext,
      isRecording: () => true,
      setAttribute: vi.fn(),
      setAttributes: vi.fn(),
      addEvent: vi.fn(),
      setStatus: vi.fn(),
      updateName: vi.fn(),
      end: vi.fn(),
      recordException: vi.fn()
    }

    // Mock the trace.getActiveSpan to return our mock span
    vi.spyOn(trace, 'getActiveSpan').mockReturnValue(mockSpan as any)

    // Log a message
    testLogger.info('Test message with invalid OTEL context')

    // Get the last log entry
    const logEntry = logs[logs.length - 1]
    expect(logEntry).toBeDefined()

    // Parse the JSON log entry
    const parsedLog = JSON.parse(logEntry)

    // Check that OTEL context is not included (invalid IDs should be filtered out)
    expect(parsedLog.trace_id).toBeUndefined()
    expect(parsedLog.span_id).toBeUndefined()
    expect(parsedLog.service).toBe('test-otel-service')
    expect(parsedLog.message).toBe('Test message with invalid OTEL context')

    // Restore the original implementation
    vi.restoreAllMocks()
  })

  test('should handle OpenTelemetry errors gracefully', () => {
    // Mock the trace.getActiveSpan to throw an error
    vi.spyOn(trace, 'getActiveSpan').mockImplementation(() => {
      throw new Error('OTEL error')
    })

    // Log a message
    testLogger.info('Test message with OTEL error')

    // Get the last log entry
    const logEntry = logs[logs.length - 1]
    expect(logEntry).toBeDefined()

    // Parse the JSON log entry
    const parsedLog = JSON.parse(logEntry)

    // Check that the log still works without OTEL context
    expect(parsedLog.trace_id).toBeUndefined()
    expect(parsedLog.span_id).toBeUndefined()
    expect(parsedLog.service).toBe('test-otel-service')
    expect(parsedLog.message).toBe('Test message with OTEL error')

    // Restore the original implementation
    vi.restoreAllMocks()
  })
})
