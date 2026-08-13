import { createLogger } from '@/src/lib/logger'

describe('createLogger', () => {
  it('should create a logger instance', () => {
    const logger = createLogger()

    expect(logger).toBeDefined()
  })

  it('should create logger with default configuration', () => {
    const logger = createLogger()

    expect(logger).toHaveProperty('info')
    expect(logger).toHaveProperty('error')
    expect(logger).toHaveProperty('warn')
    expect(logger).toHaveProperty('debug')
  })

  it('should be callable multiple times', () => {
    const logger1 = createLogger()
    const logger2 = createLogger()

    expect(logger1).toBeDefined()
    expect(logger2).toBeDefined()
  })

  it('should have required logging methods', () => {
    const logger = createLogger()

    expect(typeof logger.info).toBe('function')
    expect(typeof logger.error).toBe('function')
    expect(typeof logger.warn).toBe('function')
    expect(typeof logger.debug).toBe('function')
  })
})
