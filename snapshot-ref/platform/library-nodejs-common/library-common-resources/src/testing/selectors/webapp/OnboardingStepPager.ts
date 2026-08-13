/**
 * Onboarding Step Pager Selectors
 * Selectors for the onboarding step pager component
 */
export const OnboardingStepPagerSelectors = {
  /** Onboarding step pager dialog container */
  containerKey: 'onboarding-step-pager',
  /** Horizontal step indicators */
  horizontalIndicatorsKey: 'onboarding-step-pager--horizontal-indicators',
  /** Individual step icon */
  stepIcon: 'onboarding-step-pager--step-icon',
  /** Individual step icon with step variable */
  stepIconKeyFormat: '{step}',
  /** Step number display */
  stepNumberDisplayKey: 'onboarding-step-pager--step-number-display',
  /** Step title */
  stepTitleKey: 'onboarding-step-pager--step-title',
  /** Step description container */
  stepDescriptionKey: 'onboarding-step-pager--step-description',
  /** Validation error message */
  validationErrorKey: 'onboarding-step-pager--validation-error',
  /** Back button */
  backButtonKey: 'onboarding-step-pager--back-button',
  /** Next button */
  nextButtonKey: 'onboarding-step-pager--next-button'
} as const
