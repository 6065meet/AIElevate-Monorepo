import { action, computed, makeObservable, observable } from 'mobx'
import type { Schemas } from '@/library-common-resources/schemas'
import type {
  ImportMetadataResult,
  SamlTestConnectionPayload
} from '@/src/libs/RestService/SamlRestService'
import { BaseStore } from '@/src/stores/BaseStore'
import type { RootStore } from '@/src/stores/RootStore'

/**
 * Manages SAML identity provider CRUD operations and metadata import.
 *
 * Holds the list of configured IdPs, controls a drawer for create/edit
 * flows, and delegates persistence to SamlRestService.
 */
export class SamlIdentityProviderStore extends BaseStore {
  @observable private $providers: Schemas.SamlIdentityProvider[] = []
  @observable private $isLoading = false
  @observable private $isSaving = false
  @observable private $isDeleting = false
  @observable private $isImporting = false
  @observable private $importResult: ImportMetadataResult | null = null
  @observable private $errorMessage: string | null = null

  // ── Connection test state ──

  @observable private $testState:
    | 'idle'
    | 'pending'
    | 'testing'
    | 'success'
    | 'error' = 'idle'
  @observable private $testError: string | null = null

  private _testPollTimer: ReturnType<typeof setInterval> | null = null
  private _testTimeout: ReturnType<typeof setTimeout> | null = null
  private _testTab: Window | null = null
  private _testRunId = 0

  /**
   * Constructs a new SamlIdentityProviderStore instance.
   */
  constructor(rootStore: RootStore) {
    super(rootStore, null)

    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Fetches the list of identity providers from the API.
   * Sets isLoading while the request is in flight.
   */
  loadProviders(): Promise<void> {
    this._setLoading(true)
    this._setError(null)

    return this.environment.samlRestService
      .getIdentityProviders()
      .then(data => {
        this._setProviders(data)
        this._setLoading(false)
      })
      .catch(error => {
        this._setError(this.t('routes.config.saml.loadProvidersError'))
        this._setLoading(false)
        this.logger.error('Failed to load SAML identity providers', { error })
      })
  }

  /**
   * Clears transient drawer/test state without changing persisted providers.
   */
  resetTransientState(): void {
    this._invalidateTestRun()
    this._setImportResult(null)
    this._setTestState('idle')
    this._setTestError(null)
    this._setError(null)
  }

  /**  /**
   * Opens the Saml test in a popup, POSTing the config and redirecting to the IdP.
   * Polls test status every 2s. Times out after 3 minutes.
   */
  startConnectionTest(payload: SamlTestConnectionPayload): void {
    this._invalidateTestRun()
    const testRunId = this._testRunId

    this._setTestState('pending')
    this._setTestError(null)

    const testTab = window.open('', 'saml-test', 'width=600,height=780')

    if (!testTab) {
      this._setTestState('error')
      this._setTestError('popup_blocked')
      return
    }

    this._testTab = testTab

    this.environment.samlRestService
      .startSamlTest(payload)
      .then(({ redirectUrl, testId }) => {
        if (!this._isActiveTestRun(testRunId)) return

        if (this._testTab !== testTab || testTab.closed) {
          this._setTestState('error')
          this._setTestError('popup_closed')
          return
        }

        testTab.location.assign(redirectUrl)
        this._setTestState('testing')
        this._startPolling(testId, testRunId)
      })
      .catch(() => {
        if (!this._isActiveTestRun(testRunId)) return

        testTab.close()
        this._testTab = null
        this._setTestState('error')
        this._setTestError('Failed to start SAML connection test.')
      })
  }

  /**
   * Resets the test state back to idle.
   */
  resetTestState(): void {
    this._invalidateTestRun()
    this._setTestState('idle')
    this._setTestError(null)
  }

  /**
   * Creates a new identity provider from the given payload.
   * On success, closes the drawer and reloads the provider list.
   */
  createProvider(payload: Record<string, unknown>): Promise<void> {
    this._setSaving(true)
    this._setError(null)

    return this.environment.samlRestService
      .createIdentityProvider(payload)
      .then(() => {
        return this.loadProviders()
      })
      .then(() => {
        this._setSaving(false)
        this._closeVisibleDrawer()
      })
      .catch(error => {
        this._setError(this.t('routes.config.saml.createProviderError'))
        this._setSaving(false)
        this.logger.error('Failed to create SAML identity provider', { error })
      })
  }

  /**
   * Updates an existing identity provider with the given partial payload.
   * On success, closes the drawer and reloads the provider list.
   */
  updateProvider(
    providerId: string,
    payload: Record<string, unknown>
  ): Promise<void> {
    this._setSaving(true)
    this._setError(null)

    return this.environment.samlRestService
      .updateIdentityProvider(providerId, payload)
      .then(() => {
        return this.loadProviders()
      })
      .then(() => {
        this._setSaving(false)
        this._closeVisibleDrawer()
      })
      .catch(error => {
        this._setError(this.t('routes.config.saml.updateProviderError'))
        this._setSaving(false)
        this.logger.error('Failed to update SAML identity provider', { error })
      })
  }

  /**
   * Deletes the identity provider with the given ID and reloads the list.
   */
  deleteProvider(providerId: string): Promise<void> {
    this._setDeleting(true)
    this._setError(null)

    return this.environment.samlRestService
      .deleteIdentityProvider(providerId)
      .then(() => {
        this._setDeleting(false)

        return this.loadProviders()
      })
      .catch(error => {
        this._setError(this.t('routes.config.saml.deleteProviderError'))
        this._setDeleting(false)
        this.logger.error('Failed to delete SAML identity provider', { error })
        throw error
      })
  }

  /**
   * Fetches IdP metadata from a URL and stores the parsed result
   * for the UI to preview before creating the provider.
   */
  importFromUrl(metadataUrl: string): Promise<void> {
    this._setImporting(true)
    this._setError(null)

    return this.environment.samlRestService
      .importMetadataFromUrl(metadataUrl)
      .then(data => {
        this._setImportResult(data)
        this._setImporting(false)
      })
      .catch(error => {
        this._setError(this.t('routes.config.saml.importMetadataUrlError'))
        this._setImporting(false)
        this.logger.error('Failed to import SAML metadata from URL', { error })
      })
  }

  /**
   * Parses raw IdP metadata XML and stores the result for UI preview.
   */
  importFromFile(metadataXml: string): Promise<void> {
    this._setImporting(true)
    this._setError(null)

    return this.environment.samlRestService
      .importMetadataFromFile(metadataXml)
      .then(data => {
        this._setImportResult(data)
        this._setImporting(false)
      })
      .catch(error => {
        this._setError(this.t('routes.config.saml.importMetadataFileError'))
        this._setImporting(false)
        this.logger.error('Failed to import SAML metadata from file', { error })
      })
  }

  /**
   * Computed Properties
   */

  /** Currently loaded identity providers. */
  @computed get providers() {
    return this.$providers
  }

  /** Whether the provider list is being fetched. */
  @computed get isLoading() {
    return this.$isLoading
  }

  /** Whether a create or update request is in flight. */
  @computed get isSaving() {
    return this.$isSaving
  }

  /** Whether a delete request is in flight. */
  @computed get isDeleting() {
    return this.$isDeleting
  }

  /** Whether a metadata import request is in flight. */
  @computed get isImporting() {
    return this.$isImporting
  }

  /** Parsed metadata fields from the last import, or null. */
  @computed get importResult() {
    return this.$importResult
  }

  /** Last error message, or null. */
  @computed get errorMessage() {
    return this.$errorMessage
  }

  /** Current SAML connection test state. */
  @computed get testState() {
    return this.$testState
  }

  /** Last SAML connection test error, if any. */
  @computed get testError() {
    return this.$testError
  }
  /**
   * Actions
   */

  @action private _setProviders(providers: Schemas.SamlIdentityProvider[]) {
    this.$providers = providers
  }

  @action private _setLoading(loading: boolean) {
    this.$isLoading = loading
  }

  @action private _setSaving(saving: boolean) {
    this.$isSaving = saving
  }

  @action private _setDeleting(deleting: boolean) {
    this.$isDeleting = deleting
  }

  @action private _setImporting(importing: boolean) {
    this.$isImporting = importing
  }

  @action private _setImportResult(result: ImportMetadataResult | null) {
    this.$importResult = result
  }

  @action private _setError(message: string | null) {
    this.$errorMessage = message
  }

  @action private _setTestState(
    state: 'idle' | 'pending' | 'testing' | 'success' | 'error'
  ) {
    this.$testState = state
  }

  @action private _setTestError(error: string | null) {
    this.$testError = error
  }

  /**
   * Polls the backend every 2s for SAML test status.
   * On terminal status, stops polling and records the outcome for the drawer.
   */
  private _startPolling(testId: string, testRunId: number): void {
    this._clearTimers()

    this._testPollTimer = setInterval(() => {
      this.environment.samlRestService
        .getSamlTestStatus(testId)
        .then(result => {
          if (!this._isActiveTestRun(testRunId)) return

          if (result.status === 'error') {
            this._clearTimers()
            this._setTestState('error')
            this._setTestError(result.message ?? 'unknown_error')
            return
          }

          if (result.status === 'success') {
            this._clearTimers()

            this.environment.samlRestService
              .clearSamlTestResult(testId)
              .then(() => {
                if (!this._isActiveTestRun(testRunId)) return

                this._setTestState('success')
                this._setTestError(null)
              })
              .catch(() => {
                if (!this._isActiveTestRun(testRunId)) return

                this._setTestState('success')
              })
            return
          }

          if (this._testTab?.closed) {
            this._clearTimers()
            this._setTestState('error')
            this._setTestError('popup_closed')
          }
        })
        .catch(() => {
          if (!this._isActiveTestRun(testRunId)) return

          // Poll failures are expected (e.g. network issues), silently retry
        })
    }, 2000)

    this._testTimeout = setTimeout(
      () => {
        if (!this._isActiveTestRun(testRunId)) return

        this._clearTimers()
        this._setTestState('error')
        this._setTestError('timeout')
      },
      3 * 60 * 1000
    )
  }

  private _isActiveTestRun(testRunId: number): boolean {
    return this._testRunId === testRunId
  }

  /**
   * Cancels the current SAML test and invalidates its outstanding callbacks.
   */
  private _invalidateTestRun(): void {
    this._testRunId += 1
    this._clearTimers()

    if (this._testTab && !this._testTab.closed) {
      this._testTab.close()
    }

    this._testTab = null
  }

  private _clearTimers(): void {
    if (this._testPollTimer) {
      clearInterval(this._testPollTimer)
      this._testPollTimer = null
    }

    if (this._testTimeout) {
      clearTimeout(this._testTimeout)
      this._testTimeout = null
    }
  }

  private _closeVisibleDrawer(): void {
    this.resetTransientState()
    this.stores.samlConfigurationStore.closeProviderDrawer()
  }
}
