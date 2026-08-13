import { action, computed, makeObservable, observable, reaction } from 'mobx'
import type { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import type { UserPreferencesDomain } from '@/library-common-resources/validators/domains/UserPreferences'
import { USER_ROLES } from '@/src/constants/UserRoles'
import {
  type Ability,
  type FeatureFlags,
  type PermissionsConfig,
  PermissionsHelper
} from '@/src/helpers/PermissionsHelper'
import {
  safeGetLocalStorageItem,
  safeRemoveLocalStorageItem,
  safeSetLocalStorageItem
} from '@/src/libs/helpers/localStorage'
import { BaseStore } from '@/src/stores/BaseStore'
import type { RootStore } from '@/src/stores/RootStore'
import type { ValidRouteId, ValidRoutePath } from '../types/router'

/**
 * Store for managing user authentication state and user information
 */
export class UserStore extends BaseStore {
  @observable private $user: UserDomain.UserAccount | null = null
  @observable private $isLoading = false
  @observable private $isLoggingOut = false
  @observable private $isLoginRoute = false
  @observable private $isAutoLoginDisabled = false

  private readonly _permissionsHelper: PermissionsHelper

  /**
   * Constructor
   */
  constructor(rootStore: RootStore) {
    super(rootStore, null)

    // Initialize permissions helper with environment config
    this._permissionsHelper = PermissionsHelper.fromEnvironmentConfig(
      rootStore.environment.config,
      {} // Feature flags will be updated separately via updateFeatureFlags
    )

    makeObservable(this)

    // Set up reaction to detect no_access role and auto-logout
    this._setupNoAccessRoleReaction()
  }

  /**
   * Public Methods
   */

  /**
   * Logs out the user and clears authentication state
   */
  async logout(): Promise<void> {
    this.setIsLoggingOut(true)

    try {
      await this.environment.restService.logout()
      safeRemoveLocalStorageItem(localStorage, 'user')
      this.setUser(null)
    } finally {
      this.setIsLoggingOut(false)
    }
  }

  /**
   * Check if a specific user has a given ability
   */
  userCan(ability: Ability, user: UserDomain.UserAccount): boolean {
    return this._permissionsHelper.userCan(ability, user)
  }

  /**
   * Check if an anonymous user has a given ability
   */
  anonymousUserCan(ability: Ability): boolean {
    return this._permissionsHelper.anonymousUserCan(ability)
  }

  /**
   * Expose feature flags (mainly for debugging purposes).
   */
  getFeatureFlags(): FeatureFlags {
    return this._permissionsHelper.getFeatureFlags()
  }

  /**
   * Retrieves user preferences.
   */
  getPreferences(): Promise<UserPreferencesDomain.UserPreferencesGetResponse> {
    return this.environment.userPreferencesRestService.getUserPreferences()
  }

  /**
   * Retrieves a specific user preference.
   */
  getOnePreference(
    preferenceName: string
  ): Promise<UserPreferencesDomain.UserPreferenceGetResponse> {
    return this.environment.userPreferencesRestService.getUserPreference(
      preferenceName
    )
  }

  /**
   * Sets a user preference.
   */
  setPreference(
    preference: UserPreferencesDomain.ParsedUserPreference
  ): Promise<CommonDomain.DefaultCreateOrUpdateCommonResponse> {
    const request: UserPreferencesDomain.UserPreferencesUpsertRequest = {
      value: JSON.stringify(preference.value)
    }

    return this.environment.userPreferencesRestService.upsertUserPreference(
      preference.name,
      request
    )
  }

  /**
   * Deletes a user preference.
   */
  deletePreference(
    preferenceName: string
  ): Promise<UserPreferencesDomain.UserPreferenceDeleteResponse> {
    return this.environment.userPreferencesRestService.deleteUserPreference(
      preferenceName
    )
  }

  /**
   * Actions
   */

  /**
   * Initialize the store by loading user from localStorage
   */
  @action
  init(): void {
    this.$isAutoLoginDisabled =
      safeGetLocalStorageItem(localStorage, 'disableAutoLogin') === 'true'

    const initialUserFromLocalStorage = safeGetLocalStorageItem(
      localStorage,
      'user',
      { parseJson: true }
    )

    this.$user =
      initialUserFromLocalStorage &&
      typeof initialUserFromLocalStorage === 'object'
        ? (initialUserFromLocalStorage as UserDomain.UserAccount)
        : null
  }

  /**
   * Sets the current user and persists to localStorage
   */
  @action
  setUser(user: UserDomain.UserAccount | null): void {
    if (user) {
      safeSetLocalStorageItem(localStorage, 'user', user)
    } else {
      safeRemoveLocalStorageItem(localStorage, 'user')
    }

    this.$user = user
    this.setIsLoading(false)
  }

  /**
   * Sets the loading state
   */
  @action
  setIsLoading(isLoading: boolean): void {
    this.$isLoading = isLoading
  }

  /**
   * Sets whether the current route is the login route
   */
  @action
  setIsLoginRoute(isLoginRoute: boolean): void {
    this.$isLoginRoute = isLoginRoute
  }

  /**
   * Sets the logging out state
   */
  @action
  setIsLoggingOut(isLoggingOut: boolean): void {
    this.$isLoggingOut = isLoggingOut
  }

  /**
   * Update feature flags for permissions (should be called when LaunchDarkly flags change)
   */
  @action
  updateFeatureFlags(featureFlags: FeatureFlags): void {
    this._permissionsHelper.updateFeatureFlags(featureFlags)
  }

  /**
   * Update permissions configuration (should be called when environment config changes)
   */
  @action
  updatePermissionsConfig(config: PermissionsConfig): void {
    this._permissionsHelper.updateConfig(config)
  }

  /**
   * Sets the disableAutoLogin flag in localStorage
   */
  @action
  setIsAutoLoginDisabled(disabled: boolean): void {
    this.$isAutoLoginDisabled = disabled
    safeSetLocalStorageItem(
      localStorage,
      'disableAutoLogin',
      disabled ? 'true' : 'false'
    )
  }

  /**
   * Computed Properties
   */

  /**
   * Gets the current user
   */
  @computed
  get user(): UserDomain.UserAccount | null {
    return this.$user
  }

  /**
   * Gets the loading state
   */
  @computed
  get isLoading(): boolean {
    return this.$isLoading
  }

  /**
   * Gets the logging out state
   */
  @computed
  get isLoggingOut(): boolean {
    return this.$isLoggingOut
  }

  /**
   * Gets whether the current route is the login route
   */
  @computed
  get isLoginRoute(): boolean {
    return this.$isLoginRoute
  }

  /**
   * Gets the user's full name
   */
  @computed
  get userFullName(): string {
    return this.$user?.name || ''
  }

  /**
   * Gets the user's email
   */
  @computed
  get userEmail(): string {
    return this.$user?.email || ''
  }

  /**
   * Gets the user's first name
   */
  @computed
  get userNameFirst(): string {
    return this.$user?.name.split(' ')[0] || ''
  }

  /**
   * Gets the user's last name
   */
  @computed
  get userNameLast(): string {
    return this.$user?.name.split(' ')[1] || ''
  }

  /**
   * Gets whether the user is authenticated
   */
  @computed
  get isAuthenticated(): boolean {
    return !!this.user && !this.isLoading
  }

  /**
   * Check if the current user has a specific ability
   */
  @computed
  get currentUserCan() {
    return (ability: Ability): boolean => {
      if (!this.user || !this.isAuthenticated) {
        return this._permissionsHelper.anonymousUserCan(ability)
      }
      return this._permissionsHelper.userCan(ability, this.user)
    }
  }

  /**
   * Checks if auto-login is disabled (from localStorage)
   */
  @computed
  get isAutoLoginDisabled(): boolean {
    return this.$isAutoLoginDisabled
  }

  /**
   * Check if the current user can access a specific route by route ID
   * This is the type-safe method that should be used for route access checks
   */
  currentUserCanAccessRouteId(routeId: ValidRouteId) {
    return this._permissionsHelper.userCanAccessRoute(
      this.user,
      this.isAuthenticated,
      routeId
    )
  }

  /**
   * Check if the current user can access a specific route by path
   *
   * Use this method when you have a ValidRoutePath (e.g., from tab configurations, navigation links)
   * Use currentUserCanAccessRouteId when you have a ValidRouteId (e.g., from route definitions)
   *
   * Note: ValidRoutePath and ValidRouteId differ for index routes:
   * - ValidRoutePath: '/claim-flow' (used for navigation)
   * - ValidRouteId: '/claim-flow/' (route tree identifier)
   *
   * The permission system handles both formats correctly by checking convention-based abilities.
   */
  currentUserCanAccessRoute(pathname: ValidRoutePath) {
    return this._permissionsHelper.userCanAccessRoute(
      this.user,
      this.isAuthenticated,
      pathname
    )
  }

  /**
   * Private Methods
   */

  /**
   * Sets up a reaction to detect when user gets no_access role and auto-logout
   */
  private _setupNoAccessRoleReaction(): void {
    reaction(
      () => this.$user?.roles,
      roles => {
        // Only trigger if user exists, has roles, and includes no_access role
        if (
          this.$user &&
          roles &&
          roles.includes(USER_ROLES.NO_ACCESS) &&
          !this.$isLoggingOut
        ) {
          console.warn(
            'User has been assigned no_access role, logging out automatically'
          )
          // Disable auto-login to prevent infinite loop when using Microsoft auto-login
          this.setIsAutoLoginDisabled(true)
          // Logout and redirect to login page with access_denied error
          this.logout()
            .then(() => {
              window.location.href = '/login?error=access_denied'
            })
            .catch(error => {
              console.error(
                'Logout failed during no_access auto-logout:',
                error
              )
              // Redirect anyway to ensure user sees the access denied message
              window.location.href = '/login?error=access_denied'
            })
        }
      }
    )
  }

  /**
   * Static Methods
   */
}
