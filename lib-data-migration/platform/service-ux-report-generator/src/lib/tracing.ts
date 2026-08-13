/**
 * Tracing Configuration for service-ux-report-generator
 *
 * This module provides a wrapper around @ailevate/library-front-tracing
 * configured specifically for the service-ux-report-generator service.
 *
 * Usage:
 * Import and call initializeTracing() at the very beginning of your application:
 *
 * ```typescript
 * import { initializeTracing } from './lib/tracing'
 *
 * // Initialize tracing before any other imports or code
 * initializeTracing()
 * ```
 *
 * The tracing will only be initialized if otelEndpoint is set in the environment.
 * If not set, the function will log a warning message and skip initialization.
 */

import {
  initializeTracing as initLibraryTracing,
  resetTracingForTesting as resetLibraryTracingForTesting,
  shutdownTracing as shutdownLibraryTracing
} from '@ailevate/library-front-tracing'
import { createEnvironment } from '../environment'
import { logger } from './logger'

/**
 * Initialize OpenTelemetry tracing for service-ux-report-generator
 *
 * Uses the configuration from the environment to set up distributed tracing.
 * This function should be called at the very beginning of the application.
 *
 * @returns Promise<boolean> - Returns true if initialization was successful
 */
export const initializeTracing = async (): Promise<boolean> => {
  const env = createEnvironment()
  
  return await initLibraryTracing({
    otelEndpoint: env.config.tracing.otelEndpoint,
    serviceName: env.config.tracing.serviceName,
    serviceNamespace: env.config.tracing.serviceNamespace,
    deploymentEnvironment: process.env.DEPLOYMENT_ENVIRONMENT || 'unknown',
    platformName: process.env.PLATFORM_NAME || 'unknown',
    logger: {
      info: (message: any) => logger.info(message),
      warn: (message: any) => logger.warn(message),
      error: (message: any) => logger.error(message)
    }
  })
}

/**
 * Shutdown OpenTelemetry tracing
 *
 * Gracefully shuts down the OpenTelemetry SDK, ensuring all pending spans are exported.
 * This should be called during application shutdown.
 *
 * @returns Promise<void>
 */
export const shutdownTracing = async (): Promise<void> => {
  await shutdownLibraryTracing()
}

/**
 * Reset SDK state for testing purposes
 *
 * This function is used to reset the tracing state during testing.
 * It should only be used in test environments.
 */
export const resetSdkForTesting = (): void => {
  resetLibraryTracingForTesting()
}

// Re-export commonly used OpenTelemetry utilities for convenience
export {
  trace,
  context,
  SpanStatusCode,
  SpanKind
} from '@ailevate/library-front-tracing'
