import {
  createHttpLogger,
  createHttpLoggerOptions,
  LoggerFactory,
  withRequestId
} from '@ailevate/library-front-logging'
import { createEnvironment } from '../environment'

const env = createEnvironment()
const appConfig = env.config

// Create logger factory with service name and configuration
const loggerFactory = new LoggerFactory({
  serviceName: 'service-ux-report-generator',
  nodeEnv: appConfig.ENVIRONMENT
})

// Create the main logger instance
export const logger = loggerFactory.create()

// Create HTTP logger options for Express middleware (for backward compatibility)
export const httpLoggerOptions = createHttpLoggerOptions(logger)

// Create HTTP logger middleware using the library's function
export const httpLogger = createHttpLogger(logger)

// Re-export the withRequestId helper for backward compatibility
export { withRequestId }
