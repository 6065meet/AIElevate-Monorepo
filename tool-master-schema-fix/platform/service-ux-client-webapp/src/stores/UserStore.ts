import { action, computed, makeObservable, observable, reaction } from 'mobx'
import type { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import type { UserPreferencesDomain } from '@/library-common-resources/validators/domains/UserPreferences'
import { USER_ROLES } from '@/src/constants/UserRoles'
import {
  safeGetLocalStorageItem,
  safeRemoveLocalStorageItem,
  safeSetLocalStorageItem
} from '@/src/libs/helpers/localStorage'
import { BaseStore } from '@/src/stores/BaseStore'
import type { RootStore } from '@/src/stores/RootStore'

/**
 * Store for managing user authentication state and user information
 */
export class UserStore extends BaseStore {
  @observable private $user: UserDomain.UserAccount | null = null
  @observable private $hasValidatedAuthenticatedSession = false
  @observable private $isLoading = false
  @observable private $isLoggingOut = false
  @observable private $isLoginRoute = false
  // Browser-local override that blocks auto-login, even when auth config enables it.
  // Used to prevent redirect loops after callback failures and explicit user logout.
  @observable private $isAutoLoginDisabled = false

  /**
   * Constructor
   */
  constructor(rootStore: RootStore) {
    super(rootStore, null)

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
   * Retrieves user preferences.
   */
  getPreferences(): Promise<UserPreferencesDomain.UserPreferencesGetResponse> {
    return this.environment.userPreferencesRestService.getUserPreferences()
  }

  /**
   * Retrieves a specific user preference.
   * Returns the exact type from the discriminated union based on the preference name.
   */
  getOnePreference<
    TName extends UserPreferencesDomain.ParsedUserPreference['name']
  >(
    preferenceName: TName
  ): Promise<
    Extract<UserPreferencesDomain.ParsedUserPreference, { name: TName }>
  > {
    // Cast needed because the REST service is non-generic and returns the full
    // ParsedUserPreference union; the API guarantees the returned preference
    // matches the requested name, and TypeScript cannot correlate the runtime
    // preferenceName argument with the union member at the service boundary.
    return this.environment.userPreferencesRestService.getUserPreference(
      preferenceName
    ) as Promise<
      Extract<UserPreferencesDomain.ParsedUserPreference, { name: TName }>
    >
  }

  /**
   * Sets a user preference.
   */
  setPreference<
    TName extends UserPreferencesDomain.ParsedUserPreference['name']
  >(
    preference: Extract<
      UserPreferencesDomain.ParsedUserPreference,
      { name: TName }
    >
  ): Promise<CommonDomain.DefaultCreateOrUpdateCommonResponse> {
    const request: UserPreferencesDomain.UserPreferencesUpsertRequest =
      preference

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
   * Gets whether the current authenticated session has been confirmed by the
   * profile bootstrap query.
   */
  @computed
  get hasValidatedAuthenticatedSession(): boolean {
    return this.$hasValidatedAuthenticatedSession
  }

  /**
   * Checks if auto-login is disabled by the browser-local safety override.
   */
  @computed
  get isAutoLoginDisabled(): boolean {
    return this.$isAutoLoginDisabled
  }

  /**
   * Actions
   */

  /**
   * Initialize the store by loading user from localStorage
   */
  @action
  init(): void {
    // Keep the browser-local auto-login override across refresh/navigation.
    // Presence of the key with value 'true' means auto-login is disabled.
    this.$isAutoLoginDisabled =
      safeGetLocalStorageItem(localStorage, 'disableAutoLogin') === 'true'
    this.$hasValidatedAuthenticatedSession = false

    const initialUserFromLocalStorage = safeGetLocalStorageItem(
      localStorage,
      'user',
      { parseJson: true }
    )

    // Cast needed at the localStorage boundary: the 'user' key is written
    // exclusively by setUser() with a UserAccount payload, so a parsed object
    // is trusted to have that shape. A zod parse here would log out users with
    // legacy-stored accounts on any schema drift, which is not worth the risk
    // for a value we own end-to-end.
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
      this.$hasValidatedAuthenticatedSession = false
    }

    this.$user = user
    this.setIsLoading(false)
  }

  /**
   * Marks whether the current browser session has been validated by the
   * profile bootstrap request for authenticated routes.
   */
  @action
  setHasValidatedAuthenticatedSession(hasValidated: boolean): void {
    this.$hasValidatedAuthenticatedSession = hasValidated
  }

  /**
   * Clears the current session state after an authenticated request is rejected.
   * Disabling auto-login avoids bouncing straight back into a failing auth flow.
   */
  @action
  handleUnauthorizedAuthenticatedRequest(): void {
    this.setIsAutoLoginDisabled(true)
    this.setUser(null)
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
   * Sets the disableAutoLogin browser override.
   *
   * When enabled, login routes must skip auto-login even if provider settings
   * are configured for auto-login. This is an explicit safety brake for flows
   * like callback errors and manual logout.
   *
   * When disabled, we remove the key instead of storing 'false' so both
   * key-presence checks and store checks stay aligned.
   */
  @action
  setIsAutoLoginDisabled(disabled: boolean): void {
    this.$isAutoLoginDisabled = disabled

    if (disabled) {
      safeSetLocalStorageItem(localStorage, 'disableAutoLogin', 'true')
      return
    }

    safeRemoveLocalStorageItem(localStorage, 'disableAutoLogin')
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
