import crypto from 'node:crypto'
import type { NextFunction, Request, Response } from 'express'
import { normalizeClientIp } from '@/src/lib/normalizeClientIp'
import type { RequestWithAuth } from '../types/auth'

const API_WEBAPP_KEY_HEADER = 'x-api-webapp-key'

/**
 * Compares configured and provided API keys using constant-time comparison.
 */
function isValidApiWebappKey(
  configuredApiKey: string,
  providedApiKey: string
): boolean {
  if (!configuredApiKey || !providedApiKey) {
    return false
  }

  const configuredBuffer = Buffer.from(configuredApiKey)
  const providedBuffer = Buffer.from(providedApiKey)

  if (configuredBuffer.length !== providedBuffer.length) {
    return false
  }

  return crypto.timingSafeEqual(configuredBuffer, providedBuffer)
}

/**
 * Ensures incoming requests include a valid API webapp key when configured.
 */
export function requireApiWebappKey(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const configuredApiKey = res.locals.environment.appConfig.apiWebappKey

  // Keep local/test environments backward-compatible when no key is set.
  if (!configuredApiKey) {
    next()
    return
  }

  const providedApiKey = req.header(API_WEBAPP_KEY_HEADER) || ''

  if (isValidApiWebappKey(configuredApiKey, providedApiKey)) {
    next()
    return
  }

  res.locals.environment.logger.warn({
    message: 'Unauthorized: invalid or missing API webapp key',
    requestId: req.headers['x-request-id'] || 'unknown',
    path: req.path,
    method: req.method
  })

  res.status(401).json({ error: 'Unauthorized' })
}

/**
 * Check if a request is coming from localhost/internal sources
 * This is used for internal API testing and monitoring
 */
function isLocalhostRequest(req: Request): boolean {
  const clientIp = normalizeClientIp(req.ip || req.socket?.remoteAddress)

  // Check direct IP
  if (clientIp === '127.0.0.1') {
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
export function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
): void {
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

/**
 * Returns onboarding session email from passport user payload.
 */
export function getOnboardingSessionEmail(req: Request): string | undefined {
  const sessionWithPassport = req.session as
    | (typeof req.session & {
        passport?: { user?: unknown }
      })
    | undefined

  const passportUser = sessionWithPassport?.passport?.user

  if (typeof passportUser === 'string') {
    return passportUser
  }

  if (
    passportUser &&
    typeof passportUser === 'object' &&
    'email' in passportUser &&
    typeof passportUser.email === 'string'
  ) {
    return passportUser.email
  }

  return undefined
}

/**
 * Middleware for onboarding app routes that rely on the onboarding session namespace.
 * It validates authentication from req.session.passport.user (set by req.login)
 * and avoids main-app bypass/user-role logic.
 */
export function requireOnboardingAuth(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const { logger } = res.locals.environment

  const userEmail = getOnboardingSessionEmail(req)

  if (!userEmail) {
    logger.warn({
      message: 'Unauthorized onboarding request: missing onboarding session',
      requestId: req.headers['x-request-id'] || 'unknown',
      path: req.path,
      method: req.method
    })

    res.status(401).json({ error: 'Unauthorized' })
    return
  }

  next()
}
