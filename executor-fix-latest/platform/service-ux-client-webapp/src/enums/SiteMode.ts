/**
 * Site-wide application mode enum.
 * Used to control the overall state and behavior of the application.
 */
export enum SiteMode {
  /**
   * Undetermined application mode - the application is in an unknown state
   */
  UNDETERMINED = 'undetermined',

  /**
   * Normal application mode - standard functionality is available
   */
  NORMAL = 'normal',

  /**
   * Onboarding/setup mode - user needs to complete setup steps
   */
  ONBOARDING = 'onboarding',

  /**
   * Reconnection mode - user needs to reconfigure datastore connection
   */
  RECONNECTION = 'reconnection'
}

export type SiteModeType =
  | SiteMode.UNDETERMINED
  | SiteMode.NORMAL
  | SiteMode.ONBOARDING
  | SiteMode.RECONNECTION
