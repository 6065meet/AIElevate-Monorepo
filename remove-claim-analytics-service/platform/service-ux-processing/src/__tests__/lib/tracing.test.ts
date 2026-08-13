/**
 * Tests for the tracing wrapper module
 */

import * as tracingLibrary from '@ailevate/library-front-tracing'
import { logger } from '../../lib/logger'
import {
  initializeTracing,
  resetSdkForTesting,
  shutdownTracing
} from '../../lib/tracing'

// Mock the library
jest.mock('@ailevate/library-front-tracing', () => ({
  initializeTracing: jest.fn(),
  shutdownTracing: jest.fn(),
  resetTracingForTesting: jest.fn()
}))

// Mock dependencies
// Mock dependencies
jest.mock('../../lib/logger', () => ({
  logger: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn()
  }
}))

jest.mock('../../config', () => ({
  appConfig: {
    tracing: {
      otelEndpoint: undefined,
      serviceName: 'service-ux-api-webapp',
      serviceNamespace: 'front'
    }
  }
}))

const mockedTracingLibrary = tracingLibrary as jest.Mocked<
  typeof tracingLibrary
>
const mockedLogger = logger as jest.Mocked<typeof logger>

describe('Tracing Wrapper', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('initializeTracing', () => {
    it('should call library initializeTracing with correct config', async () => {
      const { appConfig } = require('../../config')
      appConfig.tracing.otelEndpoint = 'http://localhost:4317'
      appConfig.tracing.serviceName = 'test-service'
      appConfig.tracing.serviceNamespace = 'test-namespace'

      process.env.DEPLOYMENT_ENVIRONMENT = 'production'
      process.env.PLATFORM_NAME = 'kubernetes'

      mockedTracingLibrary.initializeTracing.mockResolvedValue(true)

      const result = await initializeTracing()

      expect(result).toBe(true)
      expect(mockedTracingLibrary.initializeTracing).toHaveBeenCalledWith({
        otelEndpoint: 'http://localhost:4317',
        serviceName: 'test-service',
        serviceNamespace: 'test-namespace',
        deploymentEnvironment: 'production',
        platformName: 'kubernetes',
        logger: expect.any(Object)
      })
    })

    it('should use default values for missing environment variables', async () => {
      const { appConfig } = require('../../config')
      appConfig.tracing.otelEndpoint = 'http://localhost:4317'
      appConfig.tracing.serviceName = 'service-ux-api-webapp'
      appConfig.tracing.serviceNamespace = 'front'

      // Save original values
      const originalDeploymentEnv = process.env.DEPLOYMENT_ENVIRONMENT
      const originalPlatformName = process.env.PLATFORM_NAME

      // Remove environment variables by deletion (required for testing undefined behavior)
      delete process.env.DEPLOYMENT_ENVIRONMENT
      delete process.env.PLATFORM_NAME

      mockedTracingLibrary.initializeTracing.mockResolvedValue(false)

      const result = await initializeTracing()

      expect(result).toBe(false)
      expect(mockedTracingLibrary.initializeTracing).toHaveBeenCalledWith({
        otelEndpoint: 'http://localhost:4317',
        serviceName: 'service-ux-api-webapp',
        serviceNamespace: 'front',
        deploymentEnvironment: 'unknown',
        platformName: 'unknown',
        logger: expect.any(Object)
      })

      // Restore original values
      if (originalDeploymentEnv !== undefined) {
        process.env.DEPLOYMENT_ENVIRONMENT = originalDeploymentEnv
      }
      if (originalPlatformName !== undefined) {
        process.env.PLATFORM_NAME = originalPlatformName
      }
    })

    it('should create logger adapter that calls service logger', async () => {
      mockedTracingLibrary.initializeTracing.mockResolvedValue(true)

      await initializeTracing()

      const loggerArg =
        mockedTracingLibrary.initializeTracing.mock.calls[0][0].logger

      const testMessage = { test: 'message' }
      loggerArg?.info(testMessage)
      loggerArg?.warn(testMessage)
      loggerArg?.error(testMessage)

      expect(mockedLogger.info).toHaveBeenCalledWith(testMessage)
      expect(mockedLogger.warn).toHaveBeenCalledWith(testMessage)
      expect(mockedLogger.error).toHaveBeenCalledWith(testMessage)
    })
  })

  describe('shutdownTracing', () => {
    it('should call library shutdownTracing', async () => {
      mockedTracingLibrary.shutdownTracing.mockResolvedValue(undefined)

      await shutdownTracing()

      expect(mockedTracingLibrary.shutdownTracing).toHaveBeenCalled()
    })

    it('should handle shutdown errors', async () => {
      const error = new Error('Shutdown failed')
      mockedTracingLibrary.shutdownTracing.mockRejectedValue(error)

      // Should not throw
      await expect(shutdownTracing()).rejects.toThrow('Shutdown failed')
    })
  })

  describe('resetSdkForTesting', () => {
    it('should call library resetTracingForTesting', () => {
      resetSdkForTesting()

      expect(mockedTracingLibrary.resetTracingForTesting).toHaveBeenCalled()
    })
  })
})
