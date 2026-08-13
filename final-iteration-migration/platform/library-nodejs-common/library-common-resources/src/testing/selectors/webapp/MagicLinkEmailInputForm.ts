/**
 * MagicLinkEmailInputForm Component Selectors
 * Webapp-specific component for magic link login email input.
 *
 * Note: Form elements (TextField, Buttons) use Design System selectors with testIdKey for targeting:
 * - TextField uses InputSelectors.container with testIdKey from emailFieldKey
 * - Submit Button uses ButtonSelectors.container with testIdKey from submitButtonKey
 * - Back Button uses ButtonSelectors.container with testIdKey from backButtonKey
 */

export const MagicLinkEmailInputFormSelectors = {
  container: 'magic-link-email-input-form--container',
  form: 'magic-link-email-input-form--form',
  description: 'magic-link-email-input-form--description',
  emailFieldKey: 'magic-link-email',
  submitButtonKey: 'magic-link-submit',
  backButtonKey: 'magic-link-back'
}
