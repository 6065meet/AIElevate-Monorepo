import {
  createHttpLogger,
  createHttpLoggerOptions,
  LoggerFactory,
  withRequestId
} from '@ailevate/library-front-logging'
import { appConfig } from '@/src/config'

// Create logger factory with service name and configuration
const loggerFactory = new LoggerFactory({
  serviceName: 'service-ux-report-generator',
  nodeEnv: appConfig.nodeEnv
})

// Create the main logger instance for direct use
export const logger = loggerFactory.create()

// Create HTTP logger options for Express middleware (for backward compatibility)
export const httpLoggerOptions = createHttpLoggerOptions(logger)

// Create HTTP logger middleware using the library's function
export const httpLogger = createHttpLogger(logger)

/**
 * Returns a new logger instance.
 */
export function createLogger() {
  return logger
}

// Re-export the withRequestId helper for backward compatibility
export { withRequestId }
