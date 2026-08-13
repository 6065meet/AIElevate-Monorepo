import { z } from 'zod'
import type { Optional } from '../types/helpers'
import type { CommonDomain } from '../validators/domains/Common'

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

  constructor(
    message = 'ValidationError',
    zodErrors?: z.ZodError<z.core.output<any>>
  ) {
    super(message)
    this.zodErrors = zodErrors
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

    return {
      type: this.type,
      error: getExceptionMessage(this),
      meta: zodErrors
        ? {
            zodErrors: JSON.stringify(zodErrors)
          }
        : undefined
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

  constructor(
    message: string = 'NotFoundError',
    zodErrors?: z.ZodError<z.core.output<any>>
  ) {
    super(message)
    this.zodErrors = zodErrors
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

    return {
      type: this.type,
      error: getExceptionMessage(this),
      meta: zodErrors
        ? {
            zodErrors: JSON.stringify(zodErrors)
          }
        : undefined
    }
  }
}

/**
 * Custom error class for internal server errors.
 */
export class InternalServerError extends CustomError {
  public readonly type = 'InternalServerError' as const
  public readonly status = 500

  constructor(message = 'InternalServerError') {
    super(message)
  }

  /**
   * Returns a structured CommonDomain.RouteError object.
   */
  getRouteError(params?: {
    error?: string
    showStackTrace?: boolean
  }): CommonDomain.RouteError {
    return {
      type: this.type,
      error: getExceptionMessage(this),
      meta:
        params?.showStackTrace && this.stack
          ? {
              stack: this.stack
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
