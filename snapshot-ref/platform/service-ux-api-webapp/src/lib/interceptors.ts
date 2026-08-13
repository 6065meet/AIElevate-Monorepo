import { get } from 'lodash'
import {
  AuthenticationError,
  BadGatewayError,
  NotFoundError,
  ServiceUnavailableError,
  ValidationError
} from '@/library-common-resources/errors/exceptions'
import type { FetchClientResponse } from '@/library-common-resources/http'
import { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import type { EnvironmentContainer } from '@/src/environment/EnvironmentContainer'

/**
 * Response interceptor for handling 503 Service Unavailable errors
 * Throws ServiceUnavailableError when specific service error pattern is detected
 */
export function createServiceUnavailableInterceptor(
  environment: EnvironmentContainer
) {
  return async (response: FetchClientResponse<any>) => {
    if (response.status !== 503) {
      return response
    }

    const isOnPrem = await environment.productSetupService.isOnPrem()

    // If not onprem, don't handle ES connection lost (and it should never happens)
    if (!isOnPrem) {
      return response
    }

    // Check for specific response patterns coming from underlying services
    if (
      // https://github.com/Ailevate-LLC/platform/blob/576ee26b6df09b57f325dd9d7324cbcae07982a3/service-ai-data/app/services/elastic_service.py#L44C27-L44C52
      /elasticsearch_unavailable/i.test(get(response, 'data.error')) ||
      // other specs kept here in case of
      /es_connection_lost/i.test(get(response, 'data.status')) ||
      // various other cases observed in the wild
      /Elasticsearch not configured/i.test(get(response, 'data.detail')) ||
      /elasticsearch_unavailable/i.test(get(response, 'data.detail')) ||
      /elasticsearch_unavailable/i.test(get(response, 'data.detail.error'))
    ) {
      environment.logger.error({
        message: 'Service Unavailable Error'
      })

      // Send an email to the administrator for product reconfiguration
      // (Email rate limiting is implemented in the service)
      environment.magicLinkService.sendReconnectionEmail({
        useStaticEmailConfiguration: true
      })

      throw new ServiceUnavailableError('External service is unavailable', {
        status:
          CommonDomain.validators.RouteErrorStatusSchema.enum.es_connection_lost
      })
    }

    // Return response unchanged if not matching our criteria
    return response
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
