import {
  createHttpLogger,
  createHttpLoggerOptions,
  LoggerFactory,
  withRequestId
} from '@ailevate/library-front-logging'
import { appConfig } from '../config'

// Create the logger factory with service-specific configuration
const loggerFactory = new LoggerFactory({
  serviceName: 'service-ux-processing',
  nodeEnv: appConfig.nodeEnv
})

// Create the main logger instance
export const logger = loggerFactory.create()

// Export the HTTP logger configuration for testing purposes
export const httpLoggerOptions = createHttpLoggerOptions(logger)

// Create the HTTP logger middleware
export const httpLogger = createHttpLogger(logger)

/**
 * Returns a new logger instance.
 */
export function createLogger() {
  return logger
}

// Re-export the helper function
export { withRequestId }
