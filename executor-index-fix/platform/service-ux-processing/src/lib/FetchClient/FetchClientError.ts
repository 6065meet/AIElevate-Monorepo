import type {
  FetchClientRequestConfig,
  FetchClientResponse
} from '@/src/lib/FetchClient/types'

/**
 * Base class for all custom errors.
 * You can assert if an error is a CustomError using `error instanceof CustomError`.
 */
export class FetchClientError extends Error {
  /** Request configuration that caused the error */
  public config?: FetchClientRequestConfig
  /** Response data if error occurred after receiving response */
  public response?: FetchClientResponse
  /** Flag for axios compatibility */
  public isAxiosError = false
  /** HTTP status code if available */
  public status?: number

  constructor(message: string) {
    super(message)
    // Ensures the correct prototype chain for instanceof checks
    Object.setPrototypeOf(this, new.target.prototype)
  }
}
