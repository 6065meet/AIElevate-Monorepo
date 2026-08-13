/**
 * Custom error class for form validation failures
 * Use this instead of throwing generic Error with string messages
 * to avoid fragile string comparisons in error handling
 *
 * @example
 * ```typescript
 * if (!form.validateAll()) {
 *   throw new FormValidationError()
 * }
 * ```
 *
 * @example
 * ```typescript
 * try {
 *   await formStore.save()
 * } catch (error) {
 *   if (error instanceof FormValidationError) {
 *     // Handle validation errors (focus first invalid field)
 *   } else {
 *     // Handle server/network errors (show toast)
 *   }
 * }
 * ```
 */
export class FormValidationError extends Error {
  constructor(message = 'Form validation failed') {
    super(message)
    this.name = 'FormValidationError'

    // Maintains proper stack trace for where error was thrown (only available in V8)
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, FormValidationError)
    }
  }
}
