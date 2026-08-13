import type { OnboardingStepStatusEntity } from '@/src/entities/OnboardingStepStatusEntity'

/**
 * Props interface for onboarding step components
 */
export interface OnboardingStepProps {
  /**
   * Whether the component is being rendered in onboarding mode
   * When true, save buttons should be hidden as save/validation is handled by the OnboardingStepPager
   */
  isOnboarding?: boolean

  /**
   * The current onboarding step entity (when in onboarding mode)
   * Used by OnboardingStepPager for navigation
   */
  currentStep?: OnboardingStepStatusEntity

  /**
   * Callback to register validation function with parent (OnboardingRoute)
   * Only called when isOnboarding is true
   */
  onRegisterValidation?: (
    validateFn: () => Promise<OnboardingStepValidationResult>
  ) => void

  /**
   * Callback to register save function with parent (OnboardingRoute)
   * Only called when isOnboarding is true
   */
  onRegisterSave?: (saveFn: () => Promise<boolean>) => void

  /**
   * Callback to register unsaved changes check function with parent (OnboardingRoute)
   * Only called when isOnboarding is true
   */
  onRegisterHasUnsavedChanges?: (hasUnsavedChangesFn: () => boolean) => void

  /**
   * Callback to register discard changes function with parent (OnboardingRoute)
   * Only called when isOnboarding is true
   */
  onRegisterDiscardChanges?: (discardChangesFn: () => void) => void
}

/**
 * Interface for onboarding step components that can be controlled by the OnboardingRoute
 * This allows the OnboardingRoute to trigger save and validation programmatically
 */
export interface OnboardingStepRef {
  /**
   * Validates the current step data
   * @returns Promise<OnboardingStepValidationResult> - validation result with optional error message
   */
  validate: () => Promise<OnboardingStepValidationResult>

  /**
   * Saves the current step data
   * @returns Promise<boolean> - true if saved successfully, false if failed
   */
  save: () => Promise<boolean>

  /**
   * Checks if there are unsaved changes
   * @returns boolean - true if there are unsaved changes
   */
  hasUnsavedChanges: () => boolean
}

/**
 * Result type for step validation
 */
export interface OnboardingStepValidationResult {
  /**
   * Whether the validation passed
   */
  isValid: boolean

  /**
   * Optional error message to display if validation failed
   */
  errorMessage?: string
}

/**
 * Result type for validation and save operations
 */
export interface OnboardingStepOperationResult {
  success: boolean
  error?: string
}
