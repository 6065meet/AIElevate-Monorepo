import { NotFoundError } from '@/library-common-resources/errors/exceptions'

export type NotFoundPageButtonBehavior = 'reload' | 'back' | (() => void)

export interface NotFoundPageOptions {
  title?: string
  description?: string
  buttonText?: string
  buttonBehavior?: NotFoundPageButtonBehavior
  documentTitle?: string
}

/**
 * Not-found error that carries display metadata for the route-level fallback.
 */
export class EmbeddedNotFoundError extends NotFoundError {
  public readonly pageOptions?: NotFoundPageOptions
  public override readonly cause?: Error

  constructor(error: Error, pageOptions?: NotFoundPageOptions) {
    super(error.message)

    this.name = 'EmbeddedNotFoundError'
    this.cause = error
    this.pageOptions = pageOptions

    if (error.stack) {
      this.stack = error.stack
    }

    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, EmbeddedNotFoundError)
    }
  }
}

export function getNotFoundPageOptions(
  error: unknown
): NotFoundPageOptions | undefined {
  return error instanceof EmbeddedNotFoundError ? error.pageOptions : undefined
}
