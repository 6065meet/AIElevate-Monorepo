/**
 * @ailevate/library-front-tracing
 *
 * OpenTelemetry Distributed Tracing Library for Node.js Frontend Services
 *
 * This library provides a standardized way to implement OpenTelemetry distributed tracing
 * across Ailevate's Node.js frontend services. It automatically instruments applications
 * and exports trace data to OTLP-compatible backends.
 *
 * @author Ailevate LLC
 * @version 0.1.0
 */

import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node'
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-grpc'
import { resourceFromAttributes } from '@opentelemetry/resources'
import { NodeSDK as OTELNodeSDK } from '@opentelemetry/sdk-node'
import { ATTR_SERVICE_NAME } from '@opentelemetry/semantic-conventions'

/**
 * Configuration options for OpenTelemetry tracing
 */
export interface TracingConfig {
  /** The endpoint URL for the OTLP trace exporter (required) */
  otelEndpoint?: string
  /** The name of the service (optional, defaults to 'unknown-service') */
  serviceName?: string
  /** The namespace of the service (optional, defaults to 'unknown') */
  serviceNamespace?: string
  /** The deployment environment (optional, defaults to 'unknown') */
  deploymentEnvironment?: string
  /** The platform name (optional, defaults to 'unknown') */
  platformName?: string
  /** Custom logger function (optional) */
  logger?: TracingLogger
}

/**
 * Logger interface for tracing operations
 */
export interface TracingLogger {
  info: (message: string | object) => void
  warn: (message: string | object) => void
  error: (message: string | object) => void
} /**
 * Default console logger implementation
 */
const defaultLogger: TracingLogger = {
  info: (message) => console.log(JSON.stringify(message)),
  warn: (message) => console.warn(JSON.stringify(message)),
  error: (message) => console.error(JSON.stringify(message)),
}

interface TracingConfigRequired extends TracingConfig {
  otelEndpoint: string | undefined
  serviceName: string
  serviceNamespace: string
  deploymentEnvironment: string
  platformName: string
  logger: TracingLogger
}

/**
 * OpenTelemetry Tracing Manager
 *
 * Manages the lifecycle of OpenTelemetry tracing for Node.js applications
 */
export class TracingManager {
  private sdk: OTELNodeSDK | null = null
  private config: TracingConfigRequired
  private logger: TracingLogger

  constructor(config: TracingConfig) {
    this.logger = config.logger || defaultLogger
    this.config = {
      otelEndpoint: config.otelEndpoint || undefined,
      serviceName: config.serviceName || 'unknown-service',
      serviceNamespace: config.serviceNamespace || 'unknown',
      deploymentEnvironment: config.deploymentEnvironment || 'unknown',
      platformName: config.platformName || 'unknown',
      logger: this.logger,
    }
  }

  /**
   * Initialize OpenTelemetry tracing
   *
   * Sets up the OpenTelemetry SDK with automatic instrumentations and OTLP export.
   * Will only initialize if otelEndpoint is provided.
   *
   * @returns Promise<boolean> - Returns true if initialization was successful, false otherwise
   */
  public async initialize(): Promise<boolean> {
    if (!this.config.otelEndpoint) {
      this.logger.warn({
        message:
          'OTEL_EXPORTER_OTLP_ENDPOINT not found in environment, skipping tracing initialization',
        requestId: 'tracing-init',
        metadata: {
          component: 'tracing',
          action: 'initialize',
          reason: 'missing_endpoint',
          serviceName: this.config.serviceName,
          serviceNamespace: this.config.serviceNamespace,
        },
      })
      return false
    }

    try {
      // Create resource with service attributes
      const resource = resourceFromAttributes({
        [ATTR_SERVICE_NAME]: this.config.serviceName,
        'service.namespace': this.config.serviceNamespace,
        'deployment.environment': this.config.deploymentEnvironment,
        'platform.name': this.config.platformName,
      })

      // Create OTLP trace exporter
      const traceExporter = new OTLPTraceExporter({
        url: this.config.otelEndpoint,
      })

      // Initialize the SDK
      this.sdk = new OTELNodeSDK({
        traceExporter,
        resource,
        instrumentations: getNodeAutoInstrumentations({
          // Disable some instrumentations that might be too verbose for frontend services
          '@opentelemetry/instrumentation-fs': {
            enabled: false,
          },
        }),
      })

      this.sdk.start()

      this.logger.info({
        message: 'Tracing initialized successfully',
        requestId: 'tracing-init',
        metadata: {
          component: 'tracing',
          action: 'initialize',
          status: 'success',
          serviceName: this.config.serviceName,
          serviceNamespace: this.config.serviceNamespace,
          endpoint: this.config.otelEndpoint,
        },
      })

      return true
    } catch (error) {
      this.sdk = null // Ensure SDK is null on error
      this.logger.error({
        message: 'Tracing initialization failed',
        requestId: 'tracing-init',
        metadata: {
          component: 'tracing',
          action: 'initialize',
          status: 'failed',
          error: error instanceof Error ? error.message : 'Unknown error',
          otelEndpoint: this.config.otelEndpoint,
          serviceName: this.config.serviceName,
          serviceNamespace: this.config.serviceNamespace,
        },
      })
      return false
    }
  }

  /**
   * Shutdown OpenTelemetry tracing
   *
   * Gracefully shuts down the OpenTelemetry SDK, ensuring all pending spans are exported.
   *
   * @returns Promise<void>
   */
  public async shutdown(): Promise<void> {
    if (!this.sdk) {
      // No SDK initialized, nothing to shut down
      return
    }

    try {
      await this.sdk.shutdown()
      this.sdk = null

      this.logger.info({
        message: 'Tracing shutdown successfully',
        requestId: 'tracing-shutdown',
        metadata: {
          component: 'tracing',
          action: 'shutdown',
          status: 'success',
        },
      })
    } catch (error) {
      this.logger.error({
        message: 'Tracing shutdown failed',
        requestId: 'tracing-shutdown',
        metadata: {
          component: 'tracing',
          action: 'shutdown',
          status: 'failed',
          error: error instanceof Error ? error.message : 'Unknown error',
          serviceName: this.config.serviceName,
          serviceNamespace: this.config.serviceNamespace,
        },
      })
    }
  }

  /**
   * Check if tracing is currently active
   *
   * @returns boolean - True if the SDK is initialized and active
   */
  public isActive(): boolean {
    return this.sdk !== null
  }

  /**
   * Get the current configuration
   *
   * @returns TracingConfig - The current tracing configuration
   */
  public getConfig(): TracingConfig {
    return { ...this.config }
  }

  /**
   * Reset the SDK state (primarily for testing purposes)
   */
  public reset(): void {
    this.sdk = null
  }
}

// Global instance for backward compatibility and ease of use
let globalTracingManager: TracingManager | null = null

/**
 * Initialize global tracing with the provided configuration
 *
 * @param config - Tracing configuration options
 * @returns Promise<boolean> - Returns true if initialization was successful
 */
export async function initializeTracing(config: TracingConfig): Promise<boolean> {
  globalTracingManager = new TracingManager(config)
  return await globalTracingManager.initialize()
}

/**
 * Shutdown global tracing
 *
 * @returns Promise<void>
 */
export async function shutdownTracing(): Promise<void> {
  if (globalTracingManager) {
    await globalTracingManager.shutdown()
  }
}

/**
 * Get the global tracing manager instance
 *
 * @returns TracingManager | null
 */
export function getTracingManager(): TracingManager | null {
  return globalTracingManager
}

/**
 * Reset global tracing state (for testing purposes)
 */
export function resetTracingForTesting(): void {
  if (globalTracingManager) {
    globalTracingManager.reset()
  }
  globalTracingManager = null
}

// Re-export commonly used OpenTelemetry utilities for convenience
export { context, SpanKind, SpanStatusCode, trace } from '@opentelemetry/api'
