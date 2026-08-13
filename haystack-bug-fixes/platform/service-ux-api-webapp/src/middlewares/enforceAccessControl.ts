import type { NextFunction, Request, RequestHandler, Response } from 'express'

export const enforceAccessControl: RequestHandler = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const { logger, appConfig } = res.locals.environment
  const user = req.user?.user

  if (!user) return next()

  let clientIp = req.ip || ''
  if (appConfig.nodeEnv === 'local' && clientIp === '::1') {
    clientIp = '127.0.0.1'
  }

  const isAdmin = user.roles?.includes('role_admin') ?? false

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

  if (
    !res.locals.environment.accessControlService.isIpAllowed(clientIp) &&
    !isAdmin
  ) {
    return forceLogout('IP Address')
  }

  if (
    !res.locals.environment.accessControlService.isEmailDomainAllowed(
      user.email
    ) &&
    !isAdmin
  ) {
    return forceLogout('Email Domain')
  }

  next()
}
