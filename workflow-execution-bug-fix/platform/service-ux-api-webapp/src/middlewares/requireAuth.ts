import type { NextFunction, Request, Response } from 'express'
import type { RequestWithAuth } from '../types/auth'

/**
 * Check if a request is coming from localhost/internal sources
 * This is used for internal API testing and monitoring
 */
const isLocalhostRequest = (req: Request): boolean => {
  const clientIp = req.ip || req.socket?.remoteAddress

  // Check direct IP
  if (
    clientIp === '127.0.0.1' ||
    clientIp === '::1' ||
    clientIp === '::ffff:127.0.0.1'
  ) {
    return true
  }

  // Don't check X-Forwarded-For header (for proxied requests) on-purpose
  // Maintain authentication for service-to-service call.
  return false
}

/**
 * Middleware that checks if a user is authenticated and has valid access
 * Sets req.userId for convenient access in routes
 * Allows bypass for localhost/internal service requests for monitoring and testing
 */
export const requireAuth = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const { logger, appConfig } = res.locals.environment
  const authReq = req as RequestWithAuth
  const userId =
    authReq.user?.user?.email || (req.headers['x-user-id'] as string) || ''
  authReq.userId = userId

  if (
    // Do not allow bypass in local environment to keep normal auth flow
    appConfig.nodeEnv !== 'local' &&
    // allow localhost/internal requests to bypass authentication on other environments
    isLocalhostRequest(req)
  ) {
    logger.info({
      message: 'Localhost request detected, bypassing authentication',
      requestId: req.headers['x-request-id'] || 'unknown',
      clientIp: req.ip,
      host: req.headers.host,
      path: req.path
    })

    // Set a default userId for localhost requests if none exists
    if (!authReq.userId) {
      authReq.userId = 'localhost-internal'
    }

    next()
    return
  }

  const userRoles = authReq.user?.user?.roles || []

  if (!authReq.isAuthenticated() || userRoles.includes('role_no_access')) {
    logger.warn({
      message: 'Unauthorized: User not authenticated or has role_no_access',
      requestId: req.headers['x-request-id'] || 'unknown',
      userId: userId || 'unknown',
      clientIp: req.ip,
      host: req.headers.host,
      userRoles: userRoles
    })
    res.status(401).json({ error: 'Unauthorized' })
    return
  }

  next()
}
