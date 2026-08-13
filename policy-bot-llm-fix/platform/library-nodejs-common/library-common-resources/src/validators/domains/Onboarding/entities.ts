import { z } from 'zod'

export const OnboardingStepSchema = z.enum([
  'magiclink',
  'security_settings',
  'create_organization',
  'invite_users'
])

export const OnboardingStepStatusSchema = z.object({
  step: OnboardingStepSchema,
  completed: z.boolean()
})

export const OnboardingWizardSchema = z.object({
  completed: z.boolean(),
  steps: OnboardingStepStatusSchema.array()
})

export const OnboardingMagicLinkResponseSchema = z.object({
  success: z.boolean(),
  message: z.string()
})

export const OnboardingMagicLinkURLSchema = z.string().url('Invalid URL')
