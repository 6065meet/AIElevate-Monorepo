import { z } from 'zod'

const ONBOARDING_STEPS = [
  'magiclink',
  'security_settings',
  'create_organization'
] as const

// Create enum from onboarding steps
export type OnboardingStepEnum = (typeof ONBOARDING_STEPS)[number]

export const OnboardingStepSchema = z.object({
  step: z.enum(ONBOARDING_STEPS),
  completed: z.boolean()
})

export type OnboardingStep = z.infer<typeof OnboardingStepSchema>

export const OnboardingStepsSchema = z.object({
  steps: z.array(OnboardingStepSchema),
  createdAt: z.string().datetime().optional(),
  updatedAt: z.string().datetime().optional()
})

export type OnboardingSteps = z.infer<typeof OnboardingStepsSchema>

// Request schemas
export const OnboardingStepsRequestSchema = OnboardingStepsSchema

export type OnboardingStepsRequest = z.infer<
  typeof OnboardingStepsRequestSchema
>

// Response schemas
export const OnboardingStepsResponseSchema = OnboardingStepsSchema.extend({
  id: z.string().optional()
})

export type OnboardingStepsResponse = z.infer<
  typeof OnboardingStepsResponseSchema
>
