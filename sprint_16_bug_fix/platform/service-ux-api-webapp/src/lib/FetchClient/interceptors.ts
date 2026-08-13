import { get } from 'lodash'
import { ServiceUnavailableError } from '@/library-common-resources/errors/exceptions'
import { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import type { FetchClientResponse } from '@/src/lib/FetchClient/types'

/**
 * Response interceptor for handling 503 Service Unavailable errors
 * Throws ServiceUnavailableError when specific service error pattern is detected
 */
export function createServiceUnavailableInterceptor() {
  return (response: FetchClientResponse<any>) => {
    // Check for 503 status with specific service error pattern
    if (
      response.status === 503 &&
      get(response, 'data.status') ===
        CommonDomain.validators.RouteErrorStatusSchema.enum.es_connection_lost
    ) {
      // Throw custom service unavailable error
      throw new ServiceUnavailableError('External service is unavailable', {
        status:
          CommonDomain.validators.RouteErrorStatusSchema.enum.es_connection_lost
      })
    }

    // Return response unchanged if not matching our criteria
    return response
  }
}
