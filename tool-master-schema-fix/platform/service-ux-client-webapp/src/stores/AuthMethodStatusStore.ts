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

  // ── Entra connection test state ──

  @observable private $entraTestState:
    | 'idle'
    | 'pending'
    | 'testing'
    | 'success'
    | 'error' = 'idle'
  @observable private $entraTestError: string | null = null

  // ── UI state ──

  @observable private $entraFormVisible = false
  @observable private $confirmDialogVisible = false
  @observable private $pendingAction: 'enable' | 'disable' | null = null
  @observable private $pendingActionCardId: string | null = null

  private _entraTestPollTimer: ReturnType<typeof setInterval> | null = null
  private _entraTestTimeout: ReturnType<typeof setTimeout> | null = null
  private _entraTestTab: Window | null = null

  /**
   * Constructs a new AuthMethodStatusStore
   */
  constructor(rootStore: RootStore) {
    super(rootStore, null)
    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Initializes the store by loading auth method statuses
   */
  async initialize(loginMethods: LoginDomain.LoginMethod[]): Promise<void> {
    this._setIsInitializing(true)

    try {
      await Promise.all(
        loginMethods.map(method => this._loadAuthMethodStatus(method))
      )
    } finally {
      this._setIsInitializing(false)
    }
  }

  /**
   * Updates authentication method status directly (without confirmation)
   */
  async setAuthMethodActive(
    methodId: LoginDomain.AuthenticationMethodId,
    active: boolean
  ): Promise<boolean> {
    if (!active && !this.canDisableMethod(methodId)) {
      return false
    }

    return await this._updateAuthMethodStatus(methodId, active)
  }

  /**
   * Stores the Entra credentials required before Microsoft authentication can be enabled
   */
  async saveEntraIdConfiguration(
    payload: LoginDomain.EntraIdConfigUpsertRequest
  ): Promise<boolean> {
    const methodId: LoginDomain.AuthenticationMethodId = 'microsoft'

    this._setMethodLoading(methodId, true)
    this._setMethodError(methodId, false)

    try {
      await this.environment.authMethodRestService.saveEntraIdConfiguration(
        payload
      )

      this._setMethodLoading(methodId, false)
      return true
    } catch (error) {
      this._setMethodError(methodId, true)
      this._setMethodLoading(methodId, false)
      console.error('Failed to save Entra ID configuration:', error)
      return false
    }
  }

  /**
   * Opens the Entra connection test in a new tab (creds already in AKV).
   * Polls the test status endpoint until completion.
   */
  startEntraConnectionTest(): void {
    this._setEntraTestState('pending')
    this._setEntraTestError(null)

    const testUrl = `${window.location.origin}/api/auth/openid?entraTest=true`
    const testTab = window.open(testUrl, 'entra-test', 'width=600,height=780')

    if (!testTab) {
      this._setEntraTestState('error')
      this._setEntraTestError('popup_blocked')
      return
    }

    this._entraTestTab = testTab
    this._setEntraTestState('testing')
    this._startPollingEntraTestStatus()
  }

  /**
   * Resets the Entra test state back to idle
   */
  resetEntraTestState(): void {
    this._clearTimers()
    this._setEntraTestState('idle')
    this._setEntraTestError(null)
  }

  /**
   * Retrieves authentication method status by ID
   */
  getAuthMethodStatus(methodId: string): Nullable<AuthMethodStatus> {
    return this.$authMethods.get(methodId) || null
  }

  /**
   * Validates whether disabling this method would leave zero enabled methods
   */
  canDisableMethod(methodId: string): boolean {
    const method = this.getAuthMethodStatus(methodId)

    if (!method?.active) return true

    return this.enabledMethodsCount > 1
  }

  /**
   * Computed Properties
   */

  /**
   * All authentication methods as array
   */
  @computed
  get authMethods(): AuthMethodStatus[] {
    return Array.from(this.$authMethods.values())
  }

  /**
   * Count of enabled authentication methods
   */
  @computed
  get enabledMethodsCount(): number {
    return this.authMethods.filter(method => method.active).length
  }

  /**
   * Whether the store is initializing
   */
  @computed
  get isInitializing(): boolean {
    return this.$isInitializing
  }

  /**
   * Whether any methods are currently loading
   */
  @computed
  get hasLoadingMethods(): boolean {
    return this.authMethods.some(method => method.isLoading)
  }

  /**
   * Current Entra connection test state
   */
  @computed
  get entraTestState(): 'idle' | 'pending' | 'testing' | 'success' | 'error' {
    return this.$entraTestState
  }

  /**
   * Last Entra connection test error, if any
   */
  @computed
  get entraTestError(): string | null {
    return this.$entraTestError
  }

  /**
   * Whether the Entra configuration form is visible
   */
  @computed
  get entraFormVisible(): boolean {
    return this.$entraFormVisible
  }

  /**
   * Whether the confirmation dialog is visible
   */
  @computed
  get confirmDialogVisible(): boolean {
    return this.$confirmDialogVisible
  }

  /**
   * Current pending action for confirmation dialog
   */
  @computed
  get pendingAction(): 'enable' | 'disable' | null {
    return this.$pendingAction
  }

  /**
   * Card ID of the pending action
   */
  @computed
  get pendingActionCardId(): string | null {
    return this.$pendingActionCardId
  }

  /**

   * Shows or hides the Entra configuration form
   */
  @action
  setEntraFormVisible(visible: boolean): void {
    this.$entraFormVisible = visible
  }

  /**
   * Shows or hides the confirmation dialog
   */
  @action
  setConfirmDialogVisible(visible: boolean): void {
    this.$confirmDialogVisible = visible
  }

  /**
   * Sets the pending action for the confirmation dialog
   */
  @action
  setPendingAction(
    action_: 'enable' | 'disable' | null,
    cardId?: string
  ): void {
    this.$pendingAction = action_
    this.$pendingActionCardId = cardId ?? null
  }

  /**
   * Private Methods
   */

  /**
   * Sets the initialization state
   */
  @action
  private _setIsInitializing(isInitializing: boolean): void {
    this.$isInitializing = isInitializing
  }

  /**
   * Updates an authentication method's status entry
   */
  @action
  private _setAuthMethodStatus(
    methodId: string,
    status: Partial<AuthMethodStatus>
  ): void {
    const existing = this.$authMethods.get(methodId)

    if (existing) {
      this.$authMethods.set(methodId, { ...existing, ...status })
      return
    }

    if (status.id && status.name !== undefined && status.active !== undefined) {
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
   * Sets the loading state for a specific method
   */
  @action
  private _setMethodLoading(methodId: string, isLoading: boolean): void {
    this._setAuthMethodStatus(methodId, { isLoading })
  }

  /**
   * Sets the error state for a specific method
   */
  @action
  private _setMethodError(methodId: string, hasError: boolean): void {
    this._setAuthMethodStatus(methodId, { hasError })
  }

  /**
   * Updates the entra test state observable
   */
  @action
  private _setEntraTestState(
    state: 'idle' | 'pending' | 'testing' | 'success' | 'error'
  ): void {
    this.$entraTestState = state
  }

  /**
   * Updates the entra test error observable
   */
  @action
  private _setEntraTestError(error: string | null): void {
    this.$entraTestError = error
  }

  /**
   * Loads authentication method status from the API
   */
  private async _loadAuthMethodStatus(
    method: LoginDomain.LoginMethod
  ): Promise<void> {
    this._setAuthMethodStatus(method.id, {
      id: method.id,
      name: method.name,
      active: method.active,
      isLoading: true,
      hasError: false
    })

    try {
      const response =
        await this.environment.authMethodRestService.getAuthMethodStatus(
          method.id
        )

      this._setAuthMethodStatus(method.id, {
        active: response.active,
        isLoading: false,
        hasError: false
      })
    } catch (error) {
      this._setMethodError(method.id, true)
      this._setMethodLoading(method.id, false)
      console.error(`Failed to load status for ${method.name}:`, error)
    }
  }

  /**
   * Updates authentication method status via the API
   */
  private async _updateAuthMethodStatus(
    methodId: LoginDomain.AuthenticationMethodId,
    active: boolean
  ): Promise<boolean> {
    this._setMethodLoading(methodId, true)
    this._setMethodError(methodId, false)

    try {
      const payload: AuthMethodToggleRequest = { active }

      await this.environment.authMethodRestService.putAuthMethodStatus(
        methodId,
        payload
      )

      this._setAuthMethodStatus(methodId, {
        active,
        isLoading: false,
        hasError: false
      })

      return true
    } catch (error) {
      this._setMethodError(methodId, true)
      this._setMethodLoading(methodId, false)
      console.error(`Failed to update status for ${methodId}:`, error)
      return false
    }
  }

  /**
   * Polls the backend to check the status of the Entra connection test.
   * When a loginEmail is returned, get from the session, the test is successful,
   * Microsoft sign-in can be enabled and the result cleared from the session.
   * Times out after 3 minutes.
   */
  private _startPollingEntraTestStatus(): void {
    this._clearTimers()

    this._entraTestPollTimer = setInterval(async () => {
      try {
        if (this._entraTestTab?.closed) {
          this._clearTimers()
          this._setEntraTestState('error')
          this._setEntraTestError('popup_closed')
          return
        }

        const result =
          await this.environment.authMethodRestService.getEntraTestStatus()

        if (result.loginEmail && result.loginEmail.includes('@')) {
          this._clearTimers()

          // Check required permissions before enabling
          if (result.hasRequiredPermissions === false) {
            await this.environment.authMethodRestService.clearEntraTestResult()

            this._setEntraTestState('error')
            this._setEntraTestError('missing_required_permissions')
            return
          }

          await this.setAuthMethodActive('microsoft', true)
          await this.environment.authMethodRestService.clearEntraTestResult()

          this._setEntraTestState('success')
          this._setEntraTestError(null)
          return
        }

        if (result.status === 'error') {
          this._clearTimers()
          this._setEntraTestState('error')
          this._setEntraTestError(result.message ?? 'unknown_error')
        }
      } catch (error) {
        console.warn('Entra test status poll failed:', error)
      }
    }, 2000)

    this._entraTestTimeout = setTimeout(
      () => {
        this._clearTimers()
        this._setEntraTestState('error')
        this._setEntraTestError('timeout')
      },
      3 * 60 * 1000
    )
  }

  /**
   * Stops the test status polling timer and timeout.
   */
  private _clearTimers(): void {
    if (this._entraTestPollTimer) {
      clearInterval(this._entraTestPollTimer)
      this._entraTestPollTimer = null
    }

    if (this._entraTestTimeout) {
      clearTimeout(this._entraTestTimeout)
      this._entraTestTimeout = null
    }
  }
}
