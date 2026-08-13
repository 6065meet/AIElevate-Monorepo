import type { NextFunction, Request, Response } from 'express'

/**
 * Handles uncaught request errors and returns a standard envelope.
 */
export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
) {
  const message =
    error instanceof Error ? error.message : 'Internal server error'

  res.status(500).json({
    data: null,
    error: {
      code: 'INTERNAL_ERROR',
      message
    },
    meta: {
      requestId: res.locals.requestId
    }
  })
}
