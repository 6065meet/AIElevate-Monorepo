import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { OnboardingDomain } from '@/library-common-resources/validators/domains/Onboarding'
import { ROUTES } from '@/src/config/routeConstants'

// Extended schema that includes the client-specific datastore_connection step
const ExtendedOnboardingStepSchema = z.union([
  OnboardingDomain.validators.OnboardingStepSchema,
  z.literal('datastore_connection')
])

const onboardingSearchSchema = z.object({
  step: ExtendedOnboardingStepSchema.optional(),
  complete: z.literal(true).optional()
})

export const Route = createFileRoute(ROUTES.ONBOARDING)({
  validateSearch: onboardingSearchSchema
})
