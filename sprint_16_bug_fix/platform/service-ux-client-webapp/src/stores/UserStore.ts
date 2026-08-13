import { action, computed, makeObservable, observable } from 'mobx'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { BaseStore } from '@/src/stores/BaseStore'
import type { RootStore } from '@/src/stores/RootStore'

/**
 * Store for managing user authentication state and user information
 */
export class UserStore extends BaseStore {
  @observable private $user: UserDomain.UserAccount | null = null
  @observable private $isLoading = false
  @observable private $isLoggingOut = false
  @observable private $isLoginRoute = false
  @observable private $isConnectionLost = false

  /**
   * Constructor
   */
  constructor(rootStore: RootStore) {
    super(rootStore, null)
    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Initialize the store by loading user from localStorage
   */
  @action
  init(): void {
    const initialUserFromLocalStorage = localStorage.getItem('user')

    this.$user = initialUserFromLocalStorage
      ? JSON.parse(initialUserFromLocalStorage)
      : null
  }

  /**
   * Logs out the user and clears authentication state
   */
  async logout(): Promise<void> {
    this.setIsLoggingOut(true)

    try {
      await this.rootStore.environment.restService.logout()
      localStorage.removeItem('user')
      this.setUser(null)
    } finally {
      this.setIsLoggingOut(false)
    }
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
   * Gets whether the connection to the server is lost
   */
  @computed
  get isConnectionLost(): boolean {
    return this.$isConnectionLost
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
   * Actions
   */

  /**
   * Sets the current user and persists to localStorage
   */
  @action
  setUser(user: UserDomain.UserAccount | null): void {
    if (user) {
      localStorage.setItem('user', JSON.stringify(user))
    } else {
      localStorage.removeItem('user')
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
   * Sets the connection lost state
   */
  @action
  setIsConnectionLost(isConnectionLost: boolean): void {
    this.$isConnectionLost = isConnectionLost
  }

  /**
   * Private Methods
   */

  /**
   * Static Methods
   */
}
