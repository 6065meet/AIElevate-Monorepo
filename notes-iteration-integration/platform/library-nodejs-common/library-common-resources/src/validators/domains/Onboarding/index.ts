import type { InferZodSchemas } from '../../utils/zod'
import {
  OnboardingMagicLinkResponseSchema,
  OnboardingMagicLinkURLSchema,
  OnboardingStepSchema,
  OnboardingStepStatusSchema,
  OnboardingWizardSchema
} from './entities'
import {
  InviteUsersRequestSchema,
  InviteUsersResponseSchema
} from './InviteUsersPost'
import { MagicLinkQuerySchema } from './OnboardingMagicLinkGet'
import { MagicLinkRequestSchema } from './OnboardingMagicLinkPost'
import {
  OnboardingWizardGetRequestSchema,
  OnboardingWizardGetResponseSchema
} from './OnboardingWizardGet'
import {
  OnboardingWizardUpdateRequestSchema,
  OnboardingWizardUpdateResponseSchema
} from './OnboardingWizardUpdate'

export const onBoardingDomainValidators = {
  OnboardingWizardGetRequestSchema,
  OnboardingWizardGetResponseSchema,
  OnboardingMagicLinkResponseSchema,
  OnboardingMagicLinkURLSchema,

  MagicLinkRequestSchema,

  MagicLinkQuerySchema,

  OnboardingWizardUpdateRequestSchema,
  OnboardingWizardUpdateResponseSchema,

  InviteUsersRequestSchema,
  InviteUsersResponseSchema,

  OnboardingStepSchema,
  OnboardingStepStatusSchema,
  OnboardingWizardSchema
}

export namespace OnboardingDomain {
  export const validators = onBoardingDomainValidators

  type Validators = InferZodSchemas<typeof onBoardingDomainValidators>

  export type OnboardingWizardGetRequest =
    Validators['OnboardingWizardGetRequestSchema']
  export type OnboardingWizardGetResponse =
    Validators['OnboardingWizardGetResponseSchema']
  export type OnboardingMagicLinkResponse =
    Validators['OnboardingMagicLinkResponseSchema']
  export type OnboardingMagicLinkURL =
    Validators['OnboardingMagicLinkURLSchema']

  export type MagicLinkRequest = Validators['MagicLinkRequestSchema']

  export type MagicLinkQuery = Validators['MagicLinkQuerySchema']

  export type OnboardingWizardUpdateRequest =
    Validators['OnboardingWizardUpdateRequestSchema']
  export type OnboardingWizardUpdateResponse =
    Validators['OnboardingWizardUpdateResponseSchema']

  export type InviteUsersRequest = Validators['InviteUsersRequestSchema']
  export type InviteUsersResponse = Validators['InviteUsersResponseSchema']

  export type OnboardingStep = Validators['OnboardingStepSchema']
  export type OnboardingStepStatus = Validators['OnboardingStepStatusSchema']
  export type OnboardingWizard = Validators['OnboardingWizardSchema']
}
