import { getExceptionMessage } from '@/library-common-resources/errors/exceptions'
import { isFetchClientError } from '@/library-common-resources/http'

export interface ConnectionTestFailureResponse {
  message: string
  error?: string
}

/**
 * Builds error details for non-throwing test-connection failures.
 */
export function buildConnectionTestErrorDetails(
  response: ConnectionTestFailureResponse
): string {
  const message = response.message?.trim() ?? ''
  const details = response.error?.trim() ?? ''

  if (details.length === 0) {
    return message
  }

  if (message.length === 0 || message === details) {
    return details
  }

  return `${message}\n\n${details}`
}

/**
 * Extracts best-available error details from a thrown request error.
 */
export function extractConnectionTestErrorDetails(error: unknown): string {
  if (isFetchClientError(error)) {
    const responseDetails = extractResponseDetails(error.response?.data)
    if (responseDetails.length > 0) {
      return responseDetails
    }
  }

  return getExceptionMessage(error)
}

function extractResponseDetails(responseData: unknown): string {
  if (typeof responseData === 'string') {
    return responseData.trim()
  }

  if (!responseData || typeof responseData !== 'object') {
    return ''
  }

  // Cast is safe: the typeof check above guarantees a non-null object, and
  // every property is read as `unknown` and re-validated by asTrimmedString.
  // TypeScript's `object` type cannot be indexed, so a view with an index
  // signature is the only way to probe arbitrary keys without per-key `in`
  // narrowing boilerplate.
  const payload = responseData as Record<string, unknown>
  const type = asTrimmedString(payload.type)
  const message =
    asTrimmedString(payload.error) ||
    asTrimmedString(payload.message) ||
    asTrimmedString(payload.detail)

  if (message.length > 0 && type.length > 0) {
    return `${type}: ${message}`
  }

  if (message.length > 0) {
    return message
  }

  if (type.length > 0) {
    return type
  }

  try {
    return JSON.stringify(payload, null, 2)
  } catch {
    return ''
  }
}

function asTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}
