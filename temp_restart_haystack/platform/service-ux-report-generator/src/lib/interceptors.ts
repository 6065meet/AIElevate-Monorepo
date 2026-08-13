import { get } from 'lodash'
import {
  AuthenticationError,
  BadGatewayError,
  NotFoundError,
  ValidationError
} from '@/library-common-resources/errors/exceptions'
import type { FetchClientResponse } from '@/library-common-resources/http'
import type { EnvironmentContainer } from '@/src/environment/EnvironmentContainer'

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

    const errorMessage = get(response, 'data.detail') || 'Validation error'
    environment.logger.error({
      message: 'Validation Error',
      errorMessage
    })

    throw new ValidationError(errorMessage)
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

    const errorMessage = get(response, 'data.detail') || 'Authentication error'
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

    const errorMessage = get(response, 'data.detail') || 'Not Found error'
    environment.logger.error({
      message: 'Not Found Error',
      errorMessage
    })

    throw new NotFoundError(errorMessage)
  }
}

/**
 * Response interceptor for handling 502 Bad Gateway errors
 * Throws BadGatewayError when a 502 response is detected
 */
export function createBadGatewayErrorInterceptor(
  environment: EnvironmentContainer
) {
  return async (response: FetchClientResponse<any>) => {
    if (response.status !== 502) {
      return response
    }

    const errorMessage = get(response, 'data.detail') || 'Bad Gateway error'
    environment.logger.error({
      message: 'Bad Gateway Error',
      errorMessage
    })

    throw new BadGatewayError(errorMessage)
  }
}
