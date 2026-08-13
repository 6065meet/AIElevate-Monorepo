import type { NextFunction, Request, Response } from 'express'

// This middleware checks if the user has one of the allowed roles
// If the user does not have the required role, it returns a 403 Forbidden response
export function requireRole(...allowedRoles: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const userRoles = req.user?.user?.roles ?? []

    const hasRole = userRoles.some(role => allowedRoles.includes(role))

    if (!hasRole) {
      return res.status(403).json({ error: 'Forbidden' })
    }

    next()
  }
}
