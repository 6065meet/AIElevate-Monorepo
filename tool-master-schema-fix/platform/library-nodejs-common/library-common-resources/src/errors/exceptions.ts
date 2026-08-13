import { z } from 'zod'
import type { Optional } from '../types/helpers'
import type { CommonDomain } from '../validators/domains/Common'

/**
 * Machine-readable reasons attached to a 404 (`NotFoundError`) via
 * `RouteError.meta.reason`, letting clients distinguish "genuinely does not
 * exist" from other causes without string-matching the human message.
 *
 * - `organization_scope`: the resource exists but lies outside the caller's
 *   accessible / selected organizations (see the Claim Flow v2 detail endpoints).
 * - `no_edi_content`: the request is valid and authorized, but there is no EDI
 *   content to download (a claim with no rendered 837, or an encounter with no
 *   claims). It is raised as a `NotFoundError` so callers that aggregate results
 *   (the bulk EDI archive) can record it per-item, but the EDI download routes
 *   translate it to `204 No Content` rather than surfacing a 404.
 */
export const NOT_FOUND_REASON = {
  organizationScope: 'organization_scope',
  noEdiContent: 'no_edi_content'
} as const

export type NotFoundReason =
  (typeof NOT_FOUND_REASON)[keyof typeof NOT_FOUND_REASON]

type StackFrame = {
  functionName?: string
  file: string
  line: number
  column: number
  raw: string
}

/**
 * Parses a stack trace string into an array of structured stack frames.
 */
function parseStackTrace(stack: string): StackFrame[] {
  return stack
    .split('\n')
    .slice(1)
    .map(line => {
      const raw = line.trim()
      const match = raw.match(/^\s*at (?:(.*?) \()?(.+):(\d+):(\d+)\)?$/)

      if (!match) {
        return null
      }

      const [, functionName, file, lineNumber, columnNumber] = match

      return {
        ...(functionName ? { functionName } : {}),
        file,
        line: Number(lineNumber),
        column: Number(columnNumber),
        raw
      }
    })
    .filter(frame => frame?.file.startsWith('node:') !== true)
    .filter((frame): frame is StackFrame => frame !== null)
}

/**
 * Base class for all custom errors.
 * You can assert if an error is a CustomError using `error instanceof CustomError`.
 */
export abstract class CustomError extends Error {
  public abstract readonly type: string
  public abstract readonly status: number

  constructor(message: string) {
    super(message)
    // Ensures the correct prototype chain for instanceof checks
    Object.setPrototypeOf(this, new.target.prototype)
    // Set the name property to the constructor name
    this.name = this.constructor.name
  }

  /**
   * Returns a structured CommonDomain.RouteError object.
   * Each error class implements this according to their needs.
   */
  abstract getRouteError(params?: any): CommonDomain.RouteError
}

/**
 * Custom error class for validation errors.
 */
export class ValidationError extends CustomError {
  public readonly type = 'ValidationError' as const
  public readonly status = 400
  public zodErrors: Optional<z.ZodError<z.core.output<any>>>
  public readonly meta?: Record<string, string>

  constructor(
    message = 'ValidationError',
    zodErrors?: z.ZodError<z.core.output<any>>,
    meta?: Record<string, string>
  ) {
    super(message)
    this.zodErrors = zodErrors
    this.meta = meta
  }

  /**
   * Returns the Zod errors in a tree structure for easier readability.
   */
  getZodErrors() {
    if (!this.zodErrors) {
      return null
    }
    return z.treeifyError(this.zodErrors)
  }

  /**
   * Returns a structured CommonDomain.RouteError object.
   */
  getRouteError(): CommonDomain.RouteError {
    const zodErrors = this.getZodErrors()
    const meta = {
      ...this.meta,
      ...(zodErrors
        ? {
            zodErrors: JSON.stringify(zodErrors)
          }
        : {})
    }

    return {
      type: this.type,
      error: getExceptionMessage(this),
      meta: Object.keys(meta).length > 0 ? meta : undefined
    }
  }
}

/**
 * Custom error class for authentication errors.
 */
export class AuthenticationError extends CustomError {
  public readonly type = 'Unauthenticated' as const
  public readonly status = 401
  public readonly responseStatus?: CommonDomain.RouteErrorStatus
  public readonly meta?: Record<string, string>

  constructor(
    message = 'AuthenticationError',
    response?: {
      status?: CommonDomain.RouteErrorStatus
      meta?: Record<string, string>
    }
  ) {
    super(message)
    this.responseStatus = response?.status
    this.meta = response?.meta
  }

  /**
   * Returns a structured CommonDomain.RouteError object.
   */
  getRouteError(): CommonDomain.RouteError & {
    status?: CommonDomain.RouteErrorStatus
  } {
    return {
      type: this.type,
      error: getExceptionMessage(this),
      ...(this.responseStatus && { status: this.responseStatus }),
      ...(this.meta && { meta: this.meta })
    }
  }
}

/**
 * Custom error class for forbidden access errors.
 */
export class ForbiddenError extends CustomError {
  public readonly type = 'Forbidden' as const
  public readonly status = 403
  public readonly responseStatus?: CommonDomain.RouteErrorStatus
  public readonly meta?: Record<string, string>

  constructor(
    message = 'ForbiddenError',
    response?: {
      status?: CommonDomain.RouteErrorStatus
      meta?: Record<string, string>
    }
  ) {
    super(message)
    this.responseStatus = response?.status
    this.meta = response?.meta
  }

  /**
   * Returns a structured CommonDomain.RouteError object.
   */
  getRouteError(): CommonDomain.RouteError & {
    status?: CommonDomain.RouteErrorStatus
  } {
    return {
      type: this.type,
      error: getExceptionMessage(this),
      ...(this.responseStatus && { status: this.responseStatus }),
      ...(this.meta && { meta: this.meta })
    }
  }
}

/**
 * Custom error class for missing document errors.
 */
export class NotFoundError extends CustomError {
  public readonly type = 'NotFound' as const
  public readonly status = 404
  public zodErrors: Optional<z.ZodError<z.core.output<any>>>
  /** Machine-readable cause, surfaced to clients via `RouteError.meta.reason`. */
  public reason: Optional<NotFoundReason>

  constructor(
    message: string = 'NotFoundError',
    options?: {
      reason?: NotFoundReason
      zodErrors?: z.ZodError<z.core.output<any>>
    }
  ) {
    super(message)
    this.zodErrors = options?.zodErrors
    this.reason = options?.reason
  }

  /**
   * Returns the Zod errors in a tree structure for easier readability.
   */
  getZodErrors() {
    if (!this.zodErrors) {
      return null
    }
    return z.treeifyError(this.zodErrors)
  }

  /**
   * Returns a structured CommonDomain.RouteError object.
   */
  getRouteError(): CommonDomain.RouteError {
    const zodErrors = this.getZodErrors()
    const meta: Record<string, string> = {}

    if (this.reason) {
      meta.reason = this.reason
    }
    if (zodErrors) {
      meta.zodErrors = JSON.stringify(zodErrors)
    }

    return {
      type: this.type,
      error: getExceptionMessage(this),
      meta: Object.keys(meta).length > 0 ? meta : undefined
    }
  }
}

/**
 * Custom error class for internal server errors.
 */
export class InternalServerError extends CustomError {
  public readonly type = 'InternalServerError' as const
  public readonly status = 500
  public readonly cause?: unknown

  constructor(message = 'InternalServerError', options?: { cause?: unknown }) {
    super(message)
    this.cause = options?.cause
  }

  /**
   * Returns a structured CommonDomain.RouteError object.
   */
  getRouteError(params?: {
    error?: string
    showStackTrace?: boolean
  }): CommonDomain.RouteError {
    const causeStack =
      this.cause instanceof Error && this.cause.stack
        ? this.cause.stack
        : undefined
    const stack = causeStack ?? this.stack
    const stackFrames = stack ? parseStackTrace(stack) : []

    return {
      type: this.type,
      error: getExceptionMessage(this),
      meta:
        params?.showStackTrace && stackFrames.length > 0
          ? {
              stack: stackFrames
            }
          : undefined
    }
  }
}

/**
 * Custom error class for not implemented features.
 */
export class NotImplementedError extends CustomError {
  public readonly type = 'NotImplemented' as const
  public readonly status = 501

  constructor(message = 'NotImplemented') {
    super(message)
  }

  /**
   * Returns a structured CommonDomain.RouteError object.
   */
  getRouteError(): CommonDomain.RouteError {
    return {
      type: this.type,
      error: getExceptionMessage(this)
    }
  }
}

/**
 * Custom error class for bad gateway errors.
 */
export class BadGatewayError extends CustomError {
  public readonly type = 'BadGateway' as const
  public readonly status = 502
  public readonly responseStatus?: CommonDomain.RouteErrorStatus
  public readonly meta?: Record<string, string>

  constructor(
    message = 'BadGatewayError',
    response?: {
      status?: CommonDomain.RouteErrorStatus
      meta?: Record<string, string>
    }
  ) {
    super(message)
    this.responseStatus = response?.status
    this.meta = response?.meta
  }

  /**
   * Returns a structured CommonDomain.RouteError object.
   */
  getRouteError(): CommonDomain.RouteError & {
    status?: CommonDomain.RouteErrorStatus
  } {
    return {
      type: this.type,
      error: getExceptionMessage(this),
      ...(this.responseStatus && { status: this.responseStatus }),
      ...(this.meta && { meta: this.meta })
    }
  }
}

/**
 * Custom error class for service unavailable errors.
 */
export class ServiceUnavailableError extends CustomError {
  public readonly type = 'ServiceUnavailable' as const
  public readonly status = 503
  public readonly responseStatus: CommonDomain.RouteErrorStatus

  constructor(
    message = 'ServiceUnavailable',
    response: {
      status: CommonDomain.RouteErrorStatus
    }
  ) {
    super(message)
    this.name = 'ServiceUnavailable'
    this.responseStatus = response.status
  }

  /**
   * Returns a structured CommonDomain.RouteError object.
   */
  getRouteError(): CommonDomain.RouteError & {
    status: CommonDomain.RouteErrorStatus
  } {
    return {
      type: this.type,
      status: this.responseStatus,
      error: getExceptionMessage(this)
    }
  }
}

/**
 * Extracts a meaningful error message from an unknown error object.
 */
export function getExceptionMessage(
  err: unknown,
  fallback = 'Unknown error occurred'
) {
  if (err instanceof Error) {
    return err.message
  }

  return fallback
}

/**
 * Retrieves the name of an error, or a fallback string if the error is not an instance of Error.
 */
export function getExceptionName(err: unknown, fallback = 'UnknownError') {
  if (err instanceof Error) {
    return err.name
  }

  return fallback
}
