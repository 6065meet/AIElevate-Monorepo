import type { NextFunction, Request, Response } from 'express'
import { isVersionedFeatureFlagEnabled } from '@/library-common-resources/utils/featureFlags'
import type { FeatureFlagDomain } from '@/library-common-resources/validators/domains/FeatureFlag'

/**
 * Returns an Express middleware that checks if a given feature flag is enabled
 * before allowing access to the route.
 */
export function requireFeatureFlag<
  TKey extends FeatureFlagDomain.FeatureFlagKey
>(
  featureFlagKey: TKey,
  defaultValue: FeatureFlagDomain.FeatureFlags[TKey],
  checkFn: (featureFlagValue: FeatureFlagDomain.FeatureFlags[TKey]) => boolean
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const featureFlagValue =
      res.locals.environment.launchDarklyClient.getFeatureFlagsCache(
        featureFlagKey,
        defaultValue
      )

    const isFFEnabled = checkFn(featureFlagValue)

    if (!isFFEnabled) {
      res.status(404).json({ error: 'Not found' })
      return
    }

    next()
  }
}

/**
 * Allows access to the route only if the "permanent-ux-ai-12497-enable-internal-endpoints" feature flag is enabled.
 */
export function requireInternalEndpointsFeatureFlag() {
  return requireFeatureFlag(
    'permanent-ux-ai-12497-enable-internal-endpoints',
    false,
    featureFlagValue => featureFlagValue === true
  )
}

/**
 * Allows access to the route only if Claim Flow version 2 is explicitly enabled.
 * The frontend can run Claim Flow v1 and v2 in parallel and decides which
 * version the user accesses when both are enabled. These /beta routes already
 * opt into version 2 by path, so version 2 does not need to be the default
 * experience.
 */
export function requireClaimFlowv2FeatureFlag() {
  return requireFeatureFlag(
    'release-ux-ai-8166-enable-claimflow-version',
    undefined,
    featureFlagValue => isVersionedFeatureFlagEnabled(featureFlagValue, 2)
  )
}

/**
 * Allows access to the route only if SAML authentication is enabled.
 */
export function requireSamlFeatureFlag() {
  return requireFeatureFlag(
    'release-ux-ai-10827-show-saml-authentication',
    false,
    featureFlagValue => featureFlagValue === true
  )
}

/**
 * Allows access to the route only if onboarding v2 is explicitly enabled.
 * The frontend decides which onboarding version the user should access when
 * multiple versions are enabled, so the backend only checks whether version 2
 * is enabled here.
 */
export function requireOnboardingv2FeatureFlag() {
  return requireFeatureFlag(
    'release-ux-ai-12884-onboarding-version',
    undefined,
    featureFlagValue => isVersionedFeatureFlagEnabled(featureFlagValue, 2)
  )
}
