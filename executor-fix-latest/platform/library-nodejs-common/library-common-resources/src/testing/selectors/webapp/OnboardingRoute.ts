/**
 * Onboarding Route Selectors
 * Selectors for the onboarding flow and its components
 */

export const OnboardingRouteSelectors = {
  /** Step number display component */
  stepNumberDisplay: 'onboarding-step-number-display',
  /** Step title heading */
  stepTitle: 'onboarding-step-title',
  /** Loading animation overlay during onboarding */
  loadingAnimation: 'onboarding-is-loading-animation',
  /** Loading animation when redirecting between steps */
  redirectingStep: 'redirecting-onboarding-step'
} as const

export const OnboardingWelcomeDialogSelectors = {
  /** Welcome dialog description text */
  description: 'onboarding-welcome-description',
  /** Get started button in welcome dialog */
  getStartedButton: 'onboarding-welcome-get-started'
} as const

export const OnboardingCompletionDialogSelectors = {
  /** Completion dialog container */
  dialog: 'onboarding-completion-dialog',
  /** Instructions text in completion dialog */
  instructions: 'onboarding-completion-instructions',
  /** Go to login page button */
  goToLoginButton: 'onboarding-completion-go-to-login',
  /** Loading animation while navigating to login */
  navigatingToLogin: 'navigating-to-login'
} as const
