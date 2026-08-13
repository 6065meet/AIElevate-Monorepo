import { randomUUID } from 'node:crypto'
import { trace } from '@opentelemetry/api'
import type { Request, Response } from 'express'
import type { DestinationStream, LoggerOptions } from 'pino'
import pino from 'pino'

// Re-export Logger type for consumers
export type { Logger } from 'pino'

/**
 * Extracts OpenTelemetry trace_id and span_id from the current span context
 * Returns an object with trace_id and span_id if available, empty object otherwise
 */
function extractOTELContext(): { trace_id?: string; span_id?: string } {
  try {
    const span = trace.getActiveSpan()
    if (!span) {
      return {}
    }

    const spanContext = span.spanContext()
    const result: { trace_id?: string; span_id?: string } = {}

    // Add trace_id if available (128-bit int formatted as 32-hex chars)
    if (
      spanContext.traceId &&
      spanContext.traceId !== '00000000000000000000000000000000'
    ) {
      result.trace_id = spanContext.traceId
    }

    // Add span_id if available (64-bit int formatted as 16-hex chars)
    if (spanContext.spanId && spanContext.spanId !== '0000000000000000') {
      result.span_id = spanContext.spanId
    }

    return result
  } catch (_error) {
    // If OpenTelemetry is not available or there's an error, return empty object
    return {}
  }
}

export interface LoggerConfig {
  /**
   * The service name to include in logs
   */
  serviceName: string
  /**
   * Environment (used to determine pretty printing)
   * When 'local' or 'development', enables pretty printing
   */
  nodeEnv?: string
  /**
   * Additional paths to redact in logs
   */
  additionalRedactionPaths?: string[]
  /**
   * Custom destination stream for logs
   */
  destination?: DestinationStream
}

export class LoggerFactory {
  readonly serviceName: string
  readonly nodeEnv: string
  readonly isLocal: boolean

  private readonly destination: DestinationStream
  private readonly redactionPaths: string[]

  constructor(config: LoggerConfig) {
    this.serviceName = config.serviceName
    this.nodeEnv = config.nodeEnv || 'production'
    this.isLocal = this.nodeEnv === 'local' || this.nodeEnv === 'development'

    this.destination =
      config.destination ||
      pino.destination({
        sync: false
      })

    // Default redaction paths for common sensitive data
    this.redactionPaths = [
      'req.headers.authorization',
      'req.headers.cookie',
      'metadata.microsoft.clientSecret',
      'metadata.session.secret',
      'metadata.sendGrid.apiKey',
      'metadata.entra.clientSecret',
      ...(config.additionalRedactionPaths || [])
    ]
  }

  private customFormatters = {
    level: (label: string, _number: number) => {
      return { level: label.toUpperCase() }
    }
  }

  private getLoggerOptions(): LoggerOptions {
    const loggerOptions: LoggerOptions = {
      messageKey: 'message',
      base: { service: this.serviceName },
      timestamp: () => `,"timestamp":"${new Date(Date.now()).toISOString()}"`,
      formatters: this.customFormatters,
      redact: {
        paths: this.redactionPaths,
        censor: '********'
      },
      // Define the custom serializers to handle additional fields
      mixin: (_context: any, _level: any) => {
        // Add OpenTelemetry trace/span IDs if available
        const otelContext = extractOTELContext()
        return {
          metadata: {},
          ...otelContext
        }
      }
    }

    // Add pretty printing for local development
    if (this.isLocal) {
      loggerOptions.transport = {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'SYS:standard',
          ignore: 'pid,hostname'
        }
      }
    }

    return loggerOptions
  }

  create() {
    return pino(this.getLoggerOptions(), this.destination)
  }
}

/**
 * Creates HTTP logger options for express middleware
 */
export function createHttpLoggerOptions(baseLogger: pino.Logger) {
  return {
    genReqId: (req: Request, res: Response) => {
      const existingID = req.headers['x-request-id']
      if (existingID) return existingID
      const id = randomUUID()
      res.setHeader('X-Request-Id', id)
      return id
    },
    logger: baseLogger
  }
}

/**
 * Creates HTTP logger middleware for express
 */
export function createHttpLogger(baseLogger: pino.Logger) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const pinoHttp = require('pino-http')
  return pinoHttp(createHttpLoggerOptions(baseLogger))
}

/**
 * Helper function to add request ID to logs
 * Usage: const requestLogger = withRequestId(logger, requestId)
 */
export function withRequestId(
  baseLogger: pino.Logger,
  requestId: string
): pino.Logger {
  return baseLogger.child({ requestId })
}
