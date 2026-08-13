/**
 * Tests for the tracing wrapper module
 */

import * as tracingLibrary from '@ailevate/library-front-tracing'
import type { TracingConfig } from '@ailevate/library-front-tracing'

// Mock the library
jest.mock('@ailevate/library-front-tracing', () => ({
  initializeTracing: jest.fn(),
  shutdownTracing: jest.fn(),
  resetTracingForTesting: jest.fn()
}))

// Mock the logger
jest.mock('../../../lib/logger', () => ({
  logger: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn()
  }
}))

// Mock the environment
jest.mock('../../../environment', () => ({
  createEnvironment: () => ({
    config: {
      tracing: {
        serviceName: 'service-ux-report-generator',
        serviceNamespace: 'front'
      }
    }
  })
}))

const mockedTracingLibrary = tracingLibrary as jest.Mocked<typeof tracingLibrary>

describe('Tracing Wrapper', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('initializeTracing', () => {
    it('should be importable and callable', async () => {
      const { initializeTracing } = await import('../../../lib/tracing')
      mockedTracingLibrary.initializeTracing.mockResolvedValue(true)
      
      const result = await initializeTracing()
      
      expect(result).toBe(true)
      expect(mockedTracingLibrary.initializeTracing).toHaveBeenCalled()
    })

    it('should pass correct configuration to library', async () => {
      const { initializeTracing } = await import('../../../lib/tracing')
      mockedTracingLibrary.initializeTracing.mockResolvedValue(true)
      
      // Set environment variables
      process.env.DEPLOYMENT_ENVIRONMENT = 'production'
      process.env.PLATFORM_NAME = 'kubernetes'
      
      await initializeTracing()
      
      expect(mockedTracingLibrary.initializeTracing).toHaveBeenCalledWith({
        serviceName: 'service-ux-report-generator',
        serviceNamespace: 'front',
        deploymentEnvironment: 'production',
        platformName: 'kubernetes',
        logger: expect.any(Object)
      })
    })

    it('should use default values for missing environment variables', async () => {
      const { initializeTracing } = await import('../../../lib/tracing')
      mockedTracingLibrary.initializeTracing.mockResolvedValue(true)
      
      // Clear environment variables
      delete process.env.DEPLOYMENT_ENVIRONMENT
      delete process.env.PLATFORM_NAME
      
      await initializeTracing()
      
      expect(mockedTracingLibrary.initializeTracing).toHaveBeenCalledWith({
        serviceName: 'service-ux-report-generator',
        serviceNamespace: 'front',
        deploymentEnvironment: 'unknown',
        platformName: 'unknown',
        logger: expect.any(Object)
      })
    })

    it('should create logger adapter that calls service logger methods', async () => {
      const { initializeTracing } = await import('../../../lib/tracing')
      const { logger } = require('../../../lib/logger')
      
      // Set up mock to capture the logger adapter
      let loggerAdapter: any
      mockedTracingLibrary.initializeTracing.mockImplementation(async (config: TracingConfig) => {
        loggerAdapter = config.logger
        return true
      })
      
      await initializeTracing()
      
      // Test the logger adapter methods
      loggerAdapter.info('test info message')
      loggerAdapter.warn('test warn message')
      loggerAdapter.error('test error message')
      
      expect(logger.info).toHaveBeenCalledWith('test info message')
      expect(logger.warn).toHaveBeenCalledWith('test warn message')
      expect(logger.error).toHaveBeenCalledWith('test error message')
    })

    it('should return false when library initialization fails', async () => {
      const { initializeTracing } = await import('../../../lib/tracing')
      mockedTracingLibrary.initializeTracing.mockResolvedValue(false)
      
      const result = await initializeTracing()
      
      expect(result).toBe(false)
    })
  })

  describe('shutdownTracing', () => {
    it('should be importable and callable', async () => {
      const { shutdownTracing } = await import('../../../lib/tracing')
      mockedTracingLibrary.shutdownTracing.mockResolvedValue(undefined)
      
      await shutdownTracing()
      
      expect(mockedTracingLibrary.shutdownTracing).toHaveBeenCalled()
    })

    it('should handle shutdown gracefully', async () => {
      const { shutdownTracing } = await import('../../../lib/tracing')
      mockedTracingLibrary.shutdownTracing.mockResolvedValue(undefined)
      
      // Test that the function completes without error
      await expect(shutdownTracing()).resolves.toBeUndefined()
    })
  })

  describe('resetSdkForTesting', () => {
    it('should be importable and callable', () => {
      const { resetSdkForTesting } = require('../../../lib/tracing')
      mockedTracingLibrary.resetTracingForTesting.mockReturnValue(undefined)
      
      resetSdkForTesting()
      
      expect(mockedTracingLibrary.resetTracingForTesting).toHaveBeenCalled()
    })

    it('should handle library reset call gracefully', () => {
      const { resetSdkForTesting } = require('../../../lib/tracing')
      
      // Test that the function completes without error
      expect(() => resetSdkForTesting()).not.toThrow()
      expect(mockedTracingLibrary.resetTracingForTesting).toHaveBeenCalled()
    })
  })
})
