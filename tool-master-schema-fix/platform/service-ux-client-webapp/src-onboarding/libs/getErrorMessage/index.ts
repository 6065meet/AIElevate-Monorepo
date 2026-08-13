import { getUpstreamValidationErrorCode } from '@/library-common-resources/utils/parsers/upstreamValidation'

/**
 * Retrieves a user-friendly error message from an unknown error object.
 */
export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message
  }
  if (typeof error === 'string') {
    return error
  }
  if (error && typeof error === 'object') {
    try {
      return JSON.stringify(error)
    } catch {
      // If the object can't be stringified, fall back to a generic message
      return 'An unknown error occurred'
    }
  }
  return 'An unknown error occurred'
}

export { getUpstreamValidationErrorCode }
