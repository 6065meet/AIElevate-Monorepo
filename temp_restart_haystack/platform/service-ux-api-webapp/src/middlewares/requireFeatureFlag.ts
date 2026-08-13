import type { NextFunction, Request, Response } from 'express'
import type { FeatureFlagDomain } from '@/library-common-resources/validators/domains/FeatureFlag'

/**
 * Returns a middleware that checks if the specified feature flag is enabled.
 * If the feature flag is disabled, responds with 404 Not Found.
 * Otherwise, calls next() to proceed to the next middleware or route handler.
 */
export function requireFeatureFlag(
  featureFlagKey: FeatureFlagDomain.FeatureFlagKey
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const isFFEnabled =
      res.locals.environment.launchDarklyClient.getFeatureFlagsCache(
        featureFlagKey,
        false
      )

    if (!isFFEnabled) {
      res.status(404).json({ error: 'Not found' })
      return
    }

    next()
  }
}
