/**
 * Tracing Configuration for service-ux-processing
 *
 * This module provides a wrapper around @ailevate/library-front-tracing
 * configured specifically for the service-ux-processing service.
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
 * The tracing will only be initialized if otelEndpoint is set in appConfig.
 * If not set, the function will log a warning message and skip initialization.
 */

import {
  initializeTracing as initLibraryTracing,
  resetTracingForTesting as resetLibraryTracingForTesting,
  shutdownTracing as shutdownLibraryTracing
} from '@ailevate/library-front-tracing'
import { appConfig } from '../config'

import { logger } from './logger'

/**
 * Initialize OpenTelemetry tracing for service-ux-processing
 *
 * Uses the configuration from appConfig.tracing to set up distributed tracing.
 * This function should be called at the very beginning of the application.
 *
 * @returns Promise<boolean> - Returns true if initialization was successful
 */
export const initializeTracing = async (): Promise<boolean> => {
  return await initLibraryTracing({
    otelEndpoint: appConfig.tracing.otelEndpoint,
    serviceName: appConfig.tracing.serviceName,
    serviceNamespace: appConfig.tracing.serviceNamespace,
    deploymentEnvironment: process.env.DEPLOYMENT_ENVIRONMENT || 'unknown',
    platformName: process.env.PLATFORM_NAME || 'unknown',
    logger: logger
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
  context,
  SpanKind,
  SpanStatusCode,
  trace
} from '@ailevate/library-front-tracing'
