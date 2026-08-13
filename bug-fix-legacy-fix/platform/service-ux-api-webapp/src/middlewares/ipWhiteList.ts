import type { NextFunction, Request, Response } from 'express'

export function ipWhitelist(req: Request, res: Response, next: NextFunction) {
  let clientIp = req.ip || ''

  if (
    res.locals.environment.appConfig.nodeEnv === 'local' &&
    clientIp === '::1'
  ) {
    clientIp = '127.0.0.1'
  }

  if (res.locals.environment.accessControlService.isIpAllowed(clientIp)) {
    return next()
  }
  res.status(403).json({ error: 'Forbidden (IP)' })
}
