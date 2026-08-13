/**
 * Login Route Selectors
 * Selectors for the login route and its components
 */

export const LoginRouteSelectors = {
  /** Login route container */
  container: 'login-route',
  /** Login sub-route container */
  subRoute: 'login-sub-route',
  /** Brand logo */
  brandLogo: 'brand-logo',
  /** Page heading */
  heading: 'heading',
  /** Page title */
  pageTitle: 'page-title',
  /** Left section */
  left: 'left',
  /** Right section */
  right: 'right',
  /** Store status indicator */
  storeStatus: 'store-status'
} as const

export const LoginSettingsSelectors = {
  /** Login settings header container */
  container: 'login-settings-header-container',
  /** Save button testid-key */
  saveButtonKey: 'button-save',
  /** Saving loading animation testid-key */
  savingLoadingAnimationKey: 'loading-animation-saving',
  /** Leave anyway button in unsaved changes dialog */
  leaveAnywayButton: 'button-leave-anyway',
  /** Sign up switch/toggle */
  signUpSwitch: 'switch-sign-up',
  /** Activate new account switch/toggle */
  activateNewAccountSwitch: 'switch-activate-new-account'
} as const
