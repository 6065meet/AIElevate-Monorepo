import type { NextFunction, Request, Response } from 'express'
import type { NodeEnv } from '@/src/config'

/**
 * Returns a middleware that checks if the current NODE_ENV is included in the specified nodeEnvs array.
 * If the current NODE_ENV is not included, responds with 404 Not Found.
 * Otherwise, calls next() to proceed to the next middleware or route handler.
 */
export function requireNodeEnvs(nodeEnvs: NodeEnv[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const hasNodeEnv = nodeEnvs.includes(
      res.locals.environment.appConfig.nodeEnv
    )

    if (!hasNodeEnv) {
      res.status(404).json({ error: 'Not found' })
      return
    }

    next()
  }
}
