import { z } from 'zod'
import { OnboardingWizardSchema } from './entities'

export const OnboardingWizardGetRequestSchema = z.object({})

export const OnboardingWizardGetResponseSchema = OnboardingWizardSchema
