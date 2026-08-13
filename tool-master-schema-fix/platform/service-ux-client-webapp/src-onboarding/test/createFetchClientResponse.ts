import type {
  FetchClientRequestConfig,
  FetchClientResponse
} from '@/library-common-resources/http'

type CreateFetchClientResponseOptions = {
  status?: number
  statusText?: string
  headers?: Record<string, string>
  config?: FetchClientRequestConfig
}

/**
 * Builds a typed fetch-client response for onboarding tests.
 */
export function createFetchClientResponse<T>(
  data: T,
  options: CreateFetchClientResponseOptions = {}
): FetchClientResponse<T> {
  return {
    data,
    status: options.status ?? 200,
    statusText: options.statusText ?? 'OK',
    headers: options.headers ?? {},
    config: options.config ?? { withCredentials: true }
  }
}
