import type { FetchClientError } from './FetchClientError'

type ErrorWithFetchClientFlag = {
  isFetchClientError?: boolean
  response?: {
    status?: number
    statusText?: string
    data?: unknown
  }
}

/**
 * Type guard for FetchClient errors.
 */
export function isFetchClientError(
  error: unknown
): error is FetchClientError & ErrorWithFetchClientFlag {
  if (!error || typeof error !== 'object') {
    return false
  }

  return (
    'isFetchClientError' in error &&
    (error as ErrorWithFetchClientFlag).isFetchClientError === true
  )
}
