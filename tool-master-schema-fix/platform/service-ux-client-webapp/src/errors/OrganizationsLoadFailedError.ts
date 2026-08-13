/**
 * Error thrown when organizations fail to load during app initialization.
 */
export class OrganizationsLoadFailedError extends Error {
  constructor(message = 'Failed to load organizations during initialization') {
    super(message)
    this.name = 'OrganizationsLoadFailedError'

    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, OrganizationsLoadFailedError)
    }
  }
}
