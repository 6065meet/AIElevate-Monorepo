/**
 * Onboarding Route Selectors
 * Selectors for the onboarding flow and its components
 */

export const OnboardingRouteSelectors = {
  /** Onboarding step container */
  step: 'onboarding-step',
  /** Format string for onboarding step-specific keys */
  stepKeyFormat: '{step}',
  /** Onboarding step icon element */
  stepIcon: 'onboarding-step-icon',
  /** Onboarding step icon key format with step variable */
  stepIconKeyFormat: '{step}',
  /** Step number display component */
  stepNumberDisplay: 'onboarding-step-number-display',
  /** Onboarding step container with step variable */
  stepNumberDisplayKeyFormat: '{step}',
  /** Step title heading */
  stepTitle: 'onboarding-step-title',
  /** Step title heading with step variable */
  stepTitleKeyFormat: '{step}',
  /** Step description text */
  stepDescription: 'onboarding-step-description',
  /** Step description text with step variable */
  stepDescriptionKeyFormat: '{step}',
  /** Loading animation overlay during onboarding */
  loadingAnimation: 'onboarding-is-loading-animation',
  /** Loading animation when redirecting between steps */
  redirectingStep: 'redirecting-onboarding-step'
} as const

export const OnboardingWelcomeDialogSelectors = {
  /** Welcome dialog title */
  title: 'onboarding-welcome-title',
  /** Welcome dialog description text */
  description: 'onboarding-welcome-description',
  /** Get started button in welcome dialog */
  getStartedButton: 'onboarding-welcome-get-started',

  /** Test ID key for the welcome steps list */
  stepListKey: 'onboarding-welcome-steps-list'
} as const

export const OnboardingCompletionDialogSelectors = {
  /** Completion dialog container */
  dialog: 'onboarding-completion-dialog',
  /** Instructions text in completion dialog */
  instructions: 'onboarding-completion-instructions',
  /** Go to login page button */
  goToLoginButtonKey: 'onboarding-completion-go-to-login',
  /** Loading animation while navigating to login */
  navigatingToLoginKey: 'navigating-to-login',
  /** Completed steps list in completion dialog */
  stepsList: 'onboarding-completion-steps',

  /** Test ID key for the completed steps list */
  stepListKey: 'onboarding-completion-steps-list'
} as const
