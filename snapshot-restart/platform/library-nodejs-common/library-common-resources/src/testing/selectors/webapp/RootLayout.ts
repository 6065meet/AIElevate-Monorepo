/**
 * Root Layout Component Selectors
 * Webapp-specific selectors for the root layout and loading states.
 */

export const RootLayoutSelectors = {
  /** Loading animation during onboarding steps fetch */
  onboardingLoading: 'onboarding-loading',
  /** Loading animation when user data is being fetched */
  userLoading: 'user-loading',
  /** Loading animation when redirecting to datastore connection */
  redirectingToDatastoreConnection: 'redirecting-to-datastore-connection',
  /** Loading animation when redirecting to onboarding */
  redirectingToOnboarding: 'redirecting-to-onboarding',
  /** Loading animation while user is logging out */
  userLoggingOut: 'user-logging-out',
  /** Loading animation while user data is being loaded (first instance) */
  userLoading1: 'user-loading-1',
  /** Loading animation while user data is being loaded (second instance) */
  userLoading2: 'user-loading-2'
} as const
