import type { NextFunction, Request, Response } from 'express'
import type { EnvironmentContainer } from '@/src/environment/EnvironmentContainer'

/**
 * Sets up the environment for each incoming request.
 */
export function setEnvironmentMiddleware(
  environmentContainer: EnvironmentContainer
) {
  return (_req: Request, res: Response, next: NextFunction) => {
    const environment = environmentContainer.getEnvironment()

    res.locals.environment = environment

    next()
  }
}
