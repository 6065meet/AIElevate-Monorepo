import type { OnboardingDomain } from '@/library-common-resources/validators/domains/Onboarding'

/**
 * Extended onboarding step enum that includes the original steps from OnboardingDomain
 * plus additional client-specific steps like 'datastore_connection'
 */
export enum OnboardingStepEnum {
  MAGICLINK = 'magiclink',
  SECURITY_SETTINGS = 'security_settings',
  CREATE_ORGANIZATION = 'create_organization',
  INVITE_USERS = 'invite_users',
  DATASTORE_CONNECTION = 'datastore_connection'
}

/**
 * Type representing all possible onboarding step values
 */
export type OnboardingStep =
  | OnboardingDomain.OnboardingStep
  | 'datastore_connection'

/**
 * Array of all onboarding step values for iteration
 */
export const ONBOARDING_STEP_VALUES: OnboardingStep[] = [
  OnboardingStepEnum.DATASTORE_CONNECTION,
  OnboardingStepEnum.MAGICLINK,
  OnboardingStepEnum.SECURITY_SETTINGS,
  OnboardingStepEnum.CREATE_ORGANIZATION,
  OnboardingStepEnum.INVITE_USERS
]

/**
 * Check if a step is a base onboarding step (from the original domain)
 */
export function isBaseOnboardingStep(
  step: OnboardingStep
): step is OnboardingDomain.OnboardingStep {
  return step !== OnboardingStepEnum.DATASTORE_CONNECTION
}

/**
 * Check if a step is a client-specific step
 */
export function isClientOnboardingStep(
  step: OnboardingStep
): step is 'datastore_connection' {
  return step === OnboardingStepEnum.DATASTORE_CONNECTION
}

/**
 * Extended onboarding step status that includes client-specific steps
 */
export type ExtendedOnboardingStepStatus =
  | OnboardingDomain.OnboardingStepStatus
  | { step: 'datastore_connection'; completed: boolean }

/**
 * Extended onboarding wizard that includes client-specific steps
 */
export type ExtendedOnboardingWizard = {
  steps: ExtendedOnboardingStepStatus[]
  completed: boolean
}
