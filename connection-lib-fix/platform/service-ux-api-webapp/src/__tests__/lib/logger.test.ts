import { randomUUID } from 'node:crypto'
import { Writable } from 'node:stream'
import {
  type Logger,
  LoggerFactory,
  withRequestId
} from '@ailevate/library-front-logging'
import { appConfig } from '../../config'
import { httpLoggerOptions } from '../../lib/logger'

// Mock appConfig
jest.mock('../../config', () => ({
  appConfig: {
    nodeEnv: 'test' // Default to test environment
  }
}))

// Mock randomUUID for httpLogger tests
jest.mock('node:crypto', () => ({
  ...jest.requireActual('node:crypto'),
  randomUUID: jest.fn(() => 'mocked-uuid-value')
}))

describe('Logger', () => {
  // Create a custom writable stream to capture logs
  let logs: string[] = []
  let testLogger: Logger
  let testLoggerFactory: LoggerFactory

  beforeEach(() => {
    // Reset the logs array
    logs = []

    // Create a writable stream that captures logs
    const testStream = new Writable({
      write(chunk, encoding, callback) {
        logs.push(chunk.toString())
        callback()
      }
    })

    testLoggerFactory = new LoggerFactory({
      serviceName: 'service-ux-api-webapp',
      nodeEnv: 'test',
      destination: testStream
    })

    testLogger = testLoggerFactory.create()
  })

  afterEach(() => {
    appConfig.nodeEnv = 'test'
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
    expect(parsedLog.service).toBe('service-ux-api-webapp')
    expect(parsedLog.message).toBe('Test log with sensitive data')
  })

  test('should redact sensitive information with request ID', () => {
    const requestId = '123e4567-e89b-12d3-a456-426614174000'
    const requestLogger = testLogger.child({ requestId })

    // Create a sample object with sensitive information
    const sensitiveData = {
      metadata: {
        session: {
          secret: 'another-session-secret'
        },
        user: {
          id: '12345' // This should NOT be redacted
        }
      }
    }

    // Log with the request logger
    requestLogger.info(sensitiveData, 'Test log with request ID')

    // Get the last log entry
    const logEntry = logs[logs.length - 1]
    expect(logEntry).toBeDefined()

    // Parse the JSON log entry
    const parsedLog = JSON.parse(logEntry)

    // Check that sensitive values are redacted
    expect(parsedLog.metadata.session.secret).toBe('********')

    // Check that non-sensitive values are NOT redacted
    expect(parsedLog.metadata.user.id).toBe('12345')

    // Check that requestId is properly included
    expect(parsedLog.requestId).toBe(requestId)
  })

  test('should configure transport for pretty printing when in local environment', () => {
    appConfig.nodeEnv = 'local'

    // Create a new LoggerFactory instance
    const localLoggerFactory = new LoggerFactory({
      serviceName: 'test-local-logger',
      nodeEnv: 'local'
    })

    // Assert that the factory recognizes it's in local mode
    expect(localLoggerFactory.isLocal).toBeTruthy()
  })

  test('should not configure transport for pretty printing when not in local environment', () => {
    appConfig.nodeEnv = 'prod'

    // Create a new LoggerFactory instance
    const prodLoggerFactory = new LoggerFactory({
      serviceName: 'test-prod-logger',
      nodeEnv: 'prod'
    })

    // Assert that the factory recognizes it's not in local mode
    expect(prodLoggerFactory.isLocal).toBeFalsy()
  })
})

describe('httpLogger genReqId', () => {
  beforeEach(() => {
    // Reset all mocks before each test
    jest.clearAllMocks()
  })

  test('should use existing x-request-id header if present', () => {
    const { genReqId } = httpLoggerOptions

    // Create a mock request with an existing x-request-id header
    const mockReq = {
      headers: {
        'x-request-id': 'existing-request-id'
      }
    } as any

    // Create a mock response
    const mockRes = {
      setHeader: jest.fn()
    } as any

    // Call the genReqId function
    const requestId = genReqId(mockReq, mockRes)

    // Assert that the existing request ID was returned
    expect(requestId).toBe('existing-request-id')

    // Verify that setHeader was not called
    expect(mockRes.setHeader).not.toHaveBeenCalled()
  })

  test('should generate a new UUID if no x-request-id header is present', () => {
    const { genReqId } = httpLoggerOptions

    // Create a mock request without an x-request-id header
    const mockReq = {
      headers: {}
    } as any

    // Create a mock response
    const mockRes = {
      setHeader: jest.fn()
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

  test('should handle various header case formats', () => {
    const { genReqId } = httpLoggerOptions

    // Create mock requests with different header case formats
    const mockReq1 = {
      headers: {
        'X-Request-ID': 'uppercase-id'
      }
    } as any

    const mockReq2 = {
      headers: {
        'X-REQUEST-ID': 'all-caps-id'
      }
    } as any

    const mockRes = {
      setHeader: jest.fn()
    } as any

    // HTTP headers are case-insensitive, but Express normalizes them to lowercase
    // This test checks if the function still returns the right value
    // In a real application, Express would have normalized these already

    // Call the genReqId function with different header cases
    const requestId1 = genReqId(mockReq1, mockRes)
    const requestId2 = genReqId(mockReq2, mockRes)

    // Since the example we're testing specifically looks for lowercase 'x-request-id',
    // we expect it to generate new UUIDs instead of using the existing headers
    expect(requestId1).toBe('mocked-uuid-value')
    expect(requestId2).toBe('mocked-uuid-value')

    // Verify setHeader was called
    expect(mockRes.setHeader).toHaveBeenCalledTimes(2)
    expect(randomUUID).toHaveBeenCalledTimes(2)
  })
})

// Test for withRequestId function
describe('withRequestId', () => {
  test('should add requestId to child logger', () => {
    // Create a mock logger
    const mockBaseLogger = {
      child: jest.fn().mockReturnValue('childLogger')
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
