/**
 * Ordered onboarding steps shown in the right-side rail.
 */
export const onboardingSteps = [
  { key: 'authenticate', label: 'Authenticate' },
  { key: 'configure', label: 'Configure ES' },
  { key: 'initialization', label: 'Initialization' }
] as const

export type OnboardingStepKey = (typeof onboardingSteps)[number]['key']
