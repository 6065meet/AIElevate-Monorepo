import {
  AuthenticationError,
  BadGatewayError,
  ForbiddenError,
  NotFoundError,
  ServiceUnavailableError,
  ValidationError
} from '@/library-common-resources/errors/exceptions'
import type { FetchClientResponse } from '@/library-common-resources/http'
import { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import type { EnvironmentContainer } from '@/src/environment/EnvironmentContainer'

/**
 * Safely parses JSON text and returns undefined when parsing fails.
 */
function tryParseJson(value: string): unknown {
  try {
    return JSON.parse(value)
  } catch {
    return undefined
  }
}

/**
 * Reads and trims a string field from an unknown object payload.
 */
function getStringField(
  value: unknown,
  field: 'detail' | 'error'
): string | undefined {
  if (!value || typeof value !== 'object') {
    return undefined
  }

  const result = (value as Record<string, unknown>)[field]
  if (typeof result !== 'string') {
    return undefined
  }

  const trimmed = result.trim()
  return trimmed.length > 0 ? trimmed : undefined
}

/**
 * Serializes an upstream error payload into a string suitable for RouteError.meta.
 */
function serializeUpstreamErrorPayload(
  responseData: unknown
): string | undefined {
  if (typeof responseData === 'string') {
    const trimmed = responseData.trim()
    return trimmed.length > 0 ? trimmed : undefined
  }

  if (responseData === undefined) {
    return undefined
  }

  try {
    return JSON.stringify(responseData)
  } catch {
    return undefined
  }
}

/**
 * Extracts a user-facing upstream error message from plain text or structured payloads.
 */
export function extractUpstreamErrorMessage(
  responseData: unknown,
  fallback: string
): string {
  if (typeof responseData === 'string') {
    const parsed = tryParseJson(responseData)
    const parsedError = getStringField(parsed, 'error')

    if (parsedError) {
      const nested = tryParseJson(parsedError)
      const nestedError = getStringField(nested, 'error')

      if (nestedError) {
        return nestedError
      }

      return parsedError
    }

    return responseData.trim() || fallback
  }

  if (responseData && typeof responseData === 'object') {
    const detail = getStringField(responseData, 'detail')
    if (detail) {
      return detail
    }

    const error = getStringField(responseData, 'error')
    if (error) {
      const nested = tryParseJson(error)
      const nestedError = getStringField(nested, 'error')

      if (nestedError) {
        return nestedError
      }

      return error
    }
  }

  return fallback
}

/**
 * Response interceptor for handling 503 Service Unavailable errors
 * Throws ServiceUnavailableError for any 503 response
 */
export function createServiceUnavailableInterceptor(
  environment: EnvironmentContainer
) {
  return async (response: FetchClientResponse<any>) => {
    if (response.status !== 503) {
      return response
    }

    environment.logger.error({
      message: 'Service Unavailable Error',
      metadata: { status: response.status }
    })

    throw new ServiceUnavailableError('External service is unavailable', {
      status:
        CommonDomain.validators.RouteErrorStatusSchema.enum.es_connection_lost
    })
  }
}

/**
 * Response interceptor for handling 400 Validation errors
 * Throws ValidationError when a 400 response is detected
 */
export function createValidationErrorInterceptor(
  environment: EnvironmentContainer
) {
  return async (response: FetchClientResponse<any>) => {
    if (response.status !== 400) {
      return response
    }

    const errorMessage = extractUpstreamErrorMessage(
      response.data,
      'Validation error'
    )
    environment.logger.error({
      message: 'Validation Error',
      errorMessage
    })

    const upstreamPayload = serializeUpstreamErrorPayload(response.data)

    throw new ValidationError(
      errorMessage,
      undefined,
      upstreamPayload
        ? {
            upstreamPayload
          }
        : undefined
    )
  }
}

/**
 * Response interceptor for handling 401 Authentication errors
 * Throws AuthenticationError when a 401 response is detected
 */
export function createAuthenticationErrorInterceptor(
  environment: EnvironmentContainer
) {
  return async (response: FetchClientResponse<any>) => {
    if (response.status !== 401) {
      return response
    }

    const errorMessage = extractUpstreamErrorMessage(
      response.data,
      'Authentication error'
    )
    environment.logger.error({
      message: 'Authentication Error',
      errorMessage
    })

    throw new AuthenticationError(errorMessage)
  }
}

/**
 * Response interceptor for handling 404 Not Found errors
 * Throws NotFoundError when a 404 response is detected
 */
export function createNotFoundErrorInterceptor(
  environment: EnvironmentContainer
) {
  return async (response: FetchClientResponse<any>) => {
    if (response.status !== 404) {
      return response
    }

    const errorMessage = extractUpstreamErrorMessage(
      response.data,
      'Not Found error'
    )
    environment.logger.error({
      message: 'Not Found Error',
      errorMessage
    })

    throw new NotFoundError(errorMessage)
  }
}

/**
 * Response interceptor for handling 403 Forbidden errors.
 */
export function createForbiddenErrorInterceptor(
  environment: EnvironmentContainer
) {
  return async (response: FetchClientResponse<any>) => {
    if (response.status !== 403) {
      return response
    }

    const errorMessage = extractUpstreamErrorMessage(
      response.data,
      'Forbidden error'
    )
    environment.logger.error({
      message: 'Forbidden Error',
      errorMessage
    })

    throw new ForbiddenError(errorMessage)
  }
}

/**
 * Response interceptor for handling 502 Bad Gateway errors.
 * Throws BadGatewayError when a 502 response is detected.
 */
export function createBadGatewayErrorInterceptor(
  environment: EnvironmentContainer
) {
  return async (response: FetchClientResponse<any>) => {
    if (response.status !== 502) {
      return response
    }

    const errorMessage = extractUpstreamErrorMessage(
      response.data,
      'Bad Gateway error'
    )
    environment.logger.error({
      message: 'Bad Gateway Error',
      errorMessage
    })

    throw new BadGatewayError(errorMessage)
  }
}
