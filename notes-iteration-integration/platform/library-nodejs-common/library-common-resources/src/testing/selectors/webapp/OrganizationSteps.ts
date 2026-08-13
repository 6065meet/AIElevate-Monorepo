/**
 * Organization Steps Component Selectors
 * Webapp-specific component for EHR connection organization creation steps.
 */

export const OrganizationStepsSelectors = {
  /** Container for the organization steps component */
  container: 'organization-steps--container',
  /** Step indicator (circle with icon) */
  stepIndicator: 'organization-steps--step-indicator',
  /** Step indicator key format with stepId token */
  stepIndicatorKeyFormat: '{stepId}',
  /** Step label container */
  stepLabel: 'organization-steps--step-label',
  /** Step label key format with stepId token */
  stepLabelKeyFormat: '{stepId}',
  /** Step number text */
  stepNumber: 'organization-steps--step-number',
  /** Step number key format with stepId token */
  stepNumberKeyFormat: '{stepId}',
  /** Step name text */
  stepName: 'organization-steps--step-name',
  /** Step name key format with stepId token */
  stepNameKeyFormat: '{stepId}'
} as const
