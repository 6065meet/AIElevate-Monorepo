import type { NextFunction, Request, RequestHandler, Response } from 'express'
import { normalizeClientIp } from '@/src/lib/normalizeClientIp'

export const enforceAccessControl: RequestHandler = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const { logger, appConfig, accessControlService } = res.locals.environment
  const user = req.user?.user

  if (!user) {
    return next()
  }

  const clientIp = normalizeClientIp(req.ip)

  const forceLogout = (reason: string) => {
    logger.warn({
      message: `Access denied: ${reason}`,
      metadata: {
        email: user.email,
        ip: clientIp,
        roles: user.roles
      }
    })

    req.logout?.(err => {
      if (err) {
        logger.error({ message: 'Logout error', error: err })
      }
      res.status(401).json({ error: `Forbidden (${reason})` })
    })

    // Fallback for environments without req.logout
    if (typeof req.logout !== 'function') {
      req.session?.destroy(() => {
        res.status(401).json({ error: `Forbidden (${reason})` })
      })
    }
  }

  if (!accessControlService.isIpAllowed(user.roles, clientIp)) {
    return forceLogout('IP Address')
  }

  if (!accessControlService.isEmailDomainAllowed(user.roles, user.email)) {
    return forceLogout('Email Domain')
  }

  next()
}
