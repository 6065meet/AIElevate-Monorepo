import type { FeatureFlagDomain } from '@/library-common-resources/validators/domains/FeatureFlag'

/**
 * Default feature flags for all tests — every flag defaults to disabled (false/empty).
 *
 * This object is intentionally typed as the strict `FeatureFlagDomain.FeatureFlags`
 * type rather than a loose record. TypeScript will produce a compile error here
 * whenever a new flag is added to the schema but not listed in this constant,
 * ensuring test coverage stays in sync with the flag registry automatically.
 *
 * To enable specific flags in a test, override `getFeatureFlags` after creating
 * the environment:
 *
 * @example
 * environment.spies.featureFlagsRestService
 *   .spyFor('getFeatureFlags')
 *   .mockResolvedValue({
 *     ...DEFAULT_TEST_FEATURE_FLAGS,
 *     'release-ux-ai-5457-claim-note': true,
 *   })
 */
export const DEFAULT_TEST_FEATURE_FLAGS: FeatureFlagDomain.FeatureFlags = {
  'debug-ux-ai-10514-true-pay-es-indices-suffix-2': '',
  'experimental-features': false,
  'permanent-ux-ai-12497-enable-internal-endpoints': false,
  'release-plat-ai-10081-nuke-claims': false,
  'release-plat-ai-7442-reset-claim-processing': false,
  'release-ux-ai-8166-enable-claimflow-version': {
    versions: [
      { value: 1, enabled: false },
      { value: 2, enabled: false }
    ],
    defaultVersion: 1
  },
  'release-ux-ai-1853-trusted-domains': false,
  'release-ux-ai-2184-security-settings': false,
  'release-ux-ai-3957-export-dashboard-pdf': false,
  'release-ux-ai-4020-show-daily-digest-reports': false,
  'release-ux-ai-4380-initial-user-onboarding-saas': false,
  'release-ux-ai-5377-claim-flow': false,
  'release-ux-ai-5457-claim-note': false,
  'release-ux-ai-570-login-documentation': false,
  'release-ux-ai-5953-ai-agent-logs': false,
  'release-ux-ai-12823-show-cf-agents-drawer': false,
  'release-ux-ai-14415-show-athenahealth-vendor': false,
  'release-ux-ai-14767-show-paragon-vendor': false,
  'release-ux-ai-8170-show-true-pay': false,
  'release-ux-ai-8960-bypass-onboarding': false,
  'release-ux-ai-9413-use-source-modified-date': false
}
