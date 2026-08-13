import type { NextFunction, Request, Response } from 'express'

/**
 * Attaches a request ID to response locals and headers.
 */
export function requestIdMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const requestId =
    req.headers['x-request-id']?.toString() ||
    `req_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`

  res.locals.requestId = requestId
  res.setHeader('x-request-id', requestId)

  next()
}
