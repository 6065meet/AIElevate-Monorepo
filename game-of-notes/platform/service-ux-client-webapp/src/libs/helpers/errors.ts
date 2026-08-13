/**
 * Formats error details including stack trace and cause for technical debugging
 *
 * @param error - The error object to format
 * @returns A formatted string with error details, stack trace, and cause information
 */
export function formatErrorDetails(error: Error): string {
  let details = `${error.toString()}${error.stack ? `\n\nStack trace:\n${error.stack}` : ''}`

  // Handle error.cause - format as Error or stringify object
  if (error.cause) {
    details += '\n\nCause:\n'
    if (error.cause instanceof Error) {
      details += `${error.cause.toString()}${error.cause.stack ? `\n${error.cause.stack}` : ''}`
    } else {
      details += JSON.stringify(error.cause, null, 2)
    }
  }

  return details
}
