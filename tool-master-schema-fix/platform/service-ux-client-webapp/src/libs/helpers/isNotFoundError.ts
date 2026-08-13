import { NotFoundError } from '@/library-common-resources/errors/exceptions'
import { isFetchClientError } from '@/library-common-resources/http'

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isNotFoundErrorInternal(error: unknown, depth: number): boolean {
  if (!error) {
    return false
  }

  if (error instanceof NotFoundError) {
    return true
  }

  if (isFetchClientError(error)) {
    return error.status === 404 || error.response?.status === 404
  }

  if (!isObject(error)) {
    return false
  }

  if (
    error.status === 404 ||
    error.type === 'NotFound' ||
    error.name === 'NotFoundError'
  ) {
    return true
  }

  const response = isObject(error.response) ? error.response : null

  if (response?.status === 404) {
    return true
  }

  if (depth > 0 || !('cause' in error) || error.cause === error) {
    return false
  }

  return isNotFoundErrorInternal(error.cause, depth + 1)
}

/**
 * Detects not-found errors without relying on class identity.
 * This supports real NotFoundError instances, fetch-client 404s,
 * and normalized errors that preserve 404 metadata.
 */
export function isNotFoundError(error: unknown): boolean {
  return isNotFoundErrorInternal(error, 0)
}

/**
 * Extracts the `RouteError.meta` map from an error's response body, tolerating
 * both fetch-client errors (`error.response.data`) and already-normalized
 * shapes that carry the body inline.
 */
function getRouteErrorMeta(
  error: unknown
): Record<string, unknown> | undefined {
  const fromBody = (body: unknown): Record<string, unknown> | undefined =>
    isObject(body) && isObject(body.meta) ? body.meta : undefined

  if (isFetchClientError(error)) {
    return fromBody(error.response?.data)
  }

  if (isObject(error)) {
    const response = isObject(error.response) ? error.response : undefined
    return fromBody(response?.data) ?? fromBody(error)
  }

  return undefined
}

/**
 * Reads the machine-readable `meta.reason` from a not-found error response (see
 * `NOT_FOUND_REASON`), letting callers distinguish e.g. an org-scope miss from a
 * genuine not-found. Returns `undefined` when no reason was provided.
 */
export function getNotFoundReason(error: unknown): string | undefined {
  const reason = getRouteErrorMeta(error)?.reason
  return typeof reason === 'string' ? reason : undefined
}
