import { action, computed, makeObservable, observable } from 'mobx'
import type { Nullable } from '@/library-common-resources/types/helpers'
import type { LoginDomain } from '@/library-common-resources/validators/domains/Login'
import { BaseStore } from '@/src/stores/BaseStore'
import type { RootStore } from '@/src/stores/RootStore'

interface AuthMethodToggleRequest {
  active: boolean
}

interface AuthMethodStatus {
  id: LoginDomain.AuthenticationMethodId
  name: string
  active: boolean
  isLoading: boolean
  hasError: boolean
}

/**
 * Store for managing authentication method status and toggle operations
 */
export class AuthMethodStatusStore extends BaseStore {
  @observable private $authMethods: Map<string, AuthMethodStatus> = new Map()
  @observable private $isInitializing: boolean = false

  constructor(rootStore: RootStore) {
    super(rootStore, null)
    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Initialize the store by loading auth method statuses
   */
  async initialize(loginMethods: LoginDomain.LoginMethod[]): Promise<void> {
    this.setIsInitializing(true)

    try {
      await Promise.all(
        loginMethods.map(method => this.loadAuthMethodStatus(method))
      )
    } finally {
      this.setIsInitializing(false)
    }
  }

  /**
   * Update authentication method status directly (without confirmation)
   */
  async setAuthMethodActive(
    methodId: LoginDomain.AuthenticationMethodId,
    active: boolean
  ): Promise<boolean> {
    // Prevent disabling the last enabled method
    if (!active && !this.canDisableMethod(methodId)) {
      return false
    }
    return await this.updateAuthMethodStatus(methodId, active)
  }

  /**
   * Computed Properties
   */

  /**
   * Get authentication method status by ID
   */
  getAuthMethodStatus(methodId: string): Nullable<AuthMethodStatus> {
    return this.$authMethods.get(methodId) || null
  }

  /**
   * Get all authentication methods as array
   */
  @computed
  get authMethods(): AuthMethodStatus[] {
    return Array.from(this.$authMethods.values())
  }

  /**
   * Get count of enabled authentication methods
   */
  @computed
  get enabledMethodsCount(): number {
    return this.authMethods.filter(method => method.active).length
  }

  /**
   * Get whether the store is initializing
   */
  @computed
  get isInitializing(): boolean {
    return this.$isInitializing
  }

  /**
   * Check if any methods are currently loading
   */
  @computed
  get hasLoadingMethods(): boolean {
    return this.authMethods.some(method => method.isLoading)
  }

  /**
   * Actions
   */

  /**
   * Set initialization state
   */
  @action
  private setIsInitializing(isInitializing: boolean): void {
    this.$isInitializing = isInitializing
  }

  /**
   * Set authentication method status
   */
  @action
  private setAuthMethodStatus(
    methodId: string,
    status: Partial<AuthMethodStatus>
  ): void {
    const existing = this.$authMethods.get(methodId)
    if (existing) {
      this.$authMethods.set(methodId, { ...existing, ...status })
    } else if (
      status.id &&
      status.name !== undefined &&
      status.active !== undefined
    ) {
      this.$authMethods.set(methodId, {
        id: status.id,
        name: status.name,
        active: status.active,
        isLoading: false,
        hasError: false,
        ...status
      })
    }
  }

  /**
   * Set loading state for a specific method
   */
  @action
  private setMethodLoading(methodId: string, isLoading: boolean): void {
    this.setAuthMethodStatus(methodId, { isLoading })
  }

  /**
   * Set error state for a specific method
   */
  @action
  private setMethodError(methodId: string, hasError: boolean): void {
    this.setAuthMethodStatus(methodId, { hasError })
  }

  /**
   * Private Methods
   */

  /**
   * Load authentication method status from API
   */
  private async loadAuthMethodStatus(
    method: LoginDomain.LoginMethod
  ): Promise<void> {
    this.setAuthMethodStatus(method.id, {
      id: method.id,
      name: method.name,
      active: method.active,
      isLoading: true,
      hasError: false
    })

    try {
      const response =
        await this.rootStore.environment.authMethodRestService.getAuthMethodStatus(
          method.id
        )

      this.setAuthMethodStatus(method.id, {
        active: response.active,
        isLoading: false,
        hasError: false
      })
    } catch (error) {
      this.setMethodError(method.id, true)
      this.setMethodLoading(method.id, false)
      console.error(`Failed to load status for ${method.name}:`, error)
    }
  }

  /**
   * Update authentication method status via API
   */
  private async updateAuthMethodStatus(
    methodId: LoginDomain.AuthenticationMethodId,
    active: boolean
  ): Promise<boolean> {
    this.setMethodLoading(methodId, true)
    this.setMethodError(methodId, false)

    try {
      const payload: AuthMethodToggleRequest = { active }

      await this.rootStore.environment.authMethodRestService.putAuthMethodStatus(
        methodId,
        payload
      )

      this.setAuthMethodStatus(methodId, {
        active,
        isLoading: false,
        hasError: false
      })

      return true
    } catch (error) {
      this.setMethodError(methodId, true)
      this.setMethodLoading(methodId, false)
      console.error(`Failed to update status for ${methodId}:`, error)
      return false
    }
  }

  /**
   * Validation Methods
   */

  /**
   * Returns whether disabling this method is valid (won't leave zero enabled methods)
   */
  canDisableMethod(methodId: string): boolean {
    const method = this.getAuthMethodStatus(methodId)
    if (!method?.active) return true // Not active, so disabling is a no-op
    return this.enabledMethodsCount > 1
  }
}
