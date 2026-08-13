import { z } from 'zod'

export const FeatureFlagGetRequestSchema = z.object({
  /** Escape hatch FF that allows disabling OnBoarding and redirects the user to RR. */
  'release-ux-ai-8960-bypass-onboarding': z.boolean(),
  'release-ux-ai-9413-use-source-modified-date': z.boolean()
})
