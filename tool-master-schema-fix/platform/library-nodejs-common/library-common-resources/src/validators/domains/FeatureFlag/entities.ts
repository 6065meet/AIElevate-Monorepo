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

const VersionEntrySchema = z.object({
  value: z.number(),
  enabled: z.boolean()
})

export const VersionFlagSchema = z.object({
  versions: z.array(VersionEntrySchema).optional(),
  defaultVersion: z.number().optional()
})

export type VersionFlagEntry = z.infer<typeof VersionEntrySchema>
export type VersionFlagValue = z.infer<typeof VersionFlagSchema>

export const FeatureFlagsSchema = z
  .object({
    'debug-ux-ai-10514-true-pay-es-indices-suffix-2': z.string().optional(),
    'experimental-features': z.boolean().optional(),
    'permanent-ux-ai-12497-enable-internal-endpoints': z.boolean().optional(),
    'release-plat-ai-7442-reset-claim-processing': z.boolean().optional(),
    'release-plat-ai-10081-nuke-claims': z.boolean().optional(),
    'release-ux-ai-570-login-documentation': z.boolean().optional(),
    'release-ux-ai-1853-trusted-domains': z.boolean().optional(),
    'release-ux-ai-2184-security-settings': z.boolean().optional(),
    'release-ux-ai-3957-export-dashboard-pdf': z.boolean().optional(),
    'release-ux-ai-4020-show-daily-digest-reports': z.boolean().optional(),
    'release-ux-ai-4380-initial-user-onboarding-saas': z.boolean().optional(),
    'release-ux-ai-5377-claim-flow': z.boolean().optional(),
    'release-ux-ai-5457-claim-note': z.boolean().optional(),
    'release-ux-ai-5953-ai-agent-logs': z.boolean().optional(),
    'release-ux-ai-12823-show-cf-agents-drawer': z.boolean().optional(),
    'release-ux-ai-14415-show-athenahealth-vendor': z.boolean().optional(),
    'release-ux-ai-14767-show-paragon-vendor': z.boolean().optional(),
    'release-ux-ai-8166-enable-claimflow-version': VersionFlagSchema.optional(),
    'release-ux-ai-8170-show-true-pay': z.boolean().optional(),
    'release-ux-ai-8960-bypass-onboarding': z.boolean().optional(),
    'release-ux-ai-9413-use-source-modified-date': z.boolean().optional(),
    'release-ux-ai-12884-onboarding-version': VersionFlagSchema.optional(),
    'release-ux-ai-10827-show-saml-authentication': z.boolean().optional()
  })
  // Important: To avoid validation issue when FFs are added/removed dynamically, we need to make all flags optional in the schema.
  .partial()

export const FeatureFlagKeySchema = FeatureFlagsSchema.keyof()

export const FeatureFlagValueSchema = z.object({
  featureFlagKey: FeatureFlagKeySchema,
  value: FeatureFlagValueTypeSchema
})
