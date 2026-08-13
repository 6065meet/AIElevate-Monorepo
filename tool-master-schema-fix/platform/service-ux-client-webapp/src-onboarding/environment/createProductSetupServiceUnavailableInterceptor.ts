import type {
  FetchClientResponse,
  ResponseInterceptor
} from '@/library-common-resources/http'
import { ProductSetupServiceUnavailableError } from '../errors/ProductSetupServiceUnavailableError'

/**
 * Response interceptor for onboarding product-setup service unavailability.
 */
export function createProductSetupServiceUnavailableInterceptor(): ResponseInterceptor {
  return async <T>(
    response: FetchClientResponse<T>
  ): Promise<FetchClientResponse<T>> => {
    if (response.status !== 503) {
      return response
    }

    throw new ProductSetupServiceUnavailableError()
  }
}
