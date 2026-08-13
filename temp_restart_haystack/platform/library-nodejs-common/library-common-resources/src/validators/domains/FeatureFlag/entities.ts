import { z } from 'zod'

/**
 * Loose type representing all feature flags as some flags can be added/removed dynamically.
 */
export const FeatureFlagValueTypeSchema = z
  .boolean()
  .or(z.string())
  .or(z.number())
  .or(z.null())
  .or(z.record(z.string(), z.any()))

export const FeatureFlagLooseRecordSchema = z.record(
  z.string(),
  FeatureFlagValueTypeSchema
)

export const FeatureFlagLooseMapSchema = z.map(
  z.string(),
  FeatureFlagValueTypeSchema
)

export const FeatureFlagsSchema = z.object({
  'permanent-ux-ai-12497-enable-internal-endpoints': z.boolean(),
  'experimental-features': z.boolean(),
  'debug-ux-ai-10514-true-pay-es-indices-suffix-2': z.string(),
  'release-plat-ai-7442-reset-claim-processing': z.boolean(),
  'release-plat-ai-10081-nuke-claims': z.boolean(),
  'release-ux-ai-570-login-documentation': z.boolean(),
  'release-ux-ai-1853-trusted-domains': z.boolean(),
  'release-ux-ai-2184-security-settings': z.boolean(),
  'release-ux-ai-3957-export-dashboard-pdf': z.boolean(),
  'release-ux-ai-4019-ehr-connection': z.boolean(),
  'release-ux-ai-4380-initial-user-onboarding-saas': z.boolean(),
  'release-ux-ai-5377-claim-flow': z.boolean(),
  // Numeric flag designating the default claim-flow version.
  // Optional because there is no natural "disabled" sentinel value for a numeric type.
  // Using z.number() instead of a strict union to avoid breaking all FF parsing if an
  // unsupported value is set in LaunchDarkly.
  'release-ux-ai-8166-claimflow-version': z.number().optional(),
  'release-ux-ai-5457-claim-note': z.boolean(),
  'release-ux-ai-5953-ai-agent-logs': z.boolean(),
  'release-ux-ai-8170-show-true-pay': z.boolean(),
  'release-ux-ai-8960-bypass-onboarding': z.boolean(),
  'release-ux-ai-9413-use-source-modified-date': z.boolean(),
  'release-ux-ai-4020-show-daily-digest-reports': z.boolean(),
  'release-ux-ai-11210-enable-clinical-notes': z.boolean(),
  'release-ux-ai-8166-show-claimflowv-2': z.boolean()
})

export const FeatureFlagKeySchema = FeatureFlagsSchema.keyof()

export const FeatureFlagValueSchema = z.object({
  featureFlagKey: FeatureFlagKeySchema,
  value: FeatureFlagValueTypeSchema
})
