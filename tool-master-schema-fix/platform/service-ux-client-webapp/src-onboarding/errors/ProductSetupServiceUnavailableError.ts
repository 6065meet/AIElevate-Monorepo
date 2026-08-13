/**
 * Explicit error thrown when onboarding product-setup service is unavailable.
 */
export class ProductSetupServiceUnavailableError extends Error {
  readonly status: number

  constructor() {
    super('Product setup service is unavailable')
    this.status = 503
  }
}
