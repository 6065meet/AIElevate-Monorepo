import {
  action,
  computed,
  type IReactionDisposer,
  makeObservable,
  observable,
  reaction
} from 'mobx'
import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { BaseStore } from '@/src/stores/BaseStore'
import type { RootStore } from '@/src/stores/RootStore'

/**
 * Configuration for a poller instance
 */
interface PollerConfig {
  intervalMs: number
  enabled: boolean
  refetchIntervalInBackground?: boolean
  refetchOnWindowFocus?: boolean
  staleTime?: number
  gcTime?: number
}

/**
 * Store for managing various data polling operations throughout the application
 */
export class DataPollerStore extends BaseStore {
  @observable private $organizationStatusPollerEnabled: boolean = false
  @observable private $organizationStatusPollerInterval: number = 3600000 // 1 hour default
  @observable private $organizationStatusPollerActive: boolean = false
  @observable private $organizationStatusPollerLastUpdate: Date | null = null
  @observable private $organizationStatusPollerError: string | null = null
  @observable private $organizationStatusPollerLoading: boolean = false
  @observable private $organizationStatusEvaluationVersion: number = 0

  private _organizationStatusTimer: number | null = null
  private _hasInitializedOrganizationsRecoveryReaction: boolean = false
  private _organizationsRecoveryDisposer: IReactionDisposer | null = null

  /**
   * Constructs a new DataPollerStore instance
   */
  constructor(rootStore: RootStore) {
    super(rootStore, null)
    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Starts the organization status poller with the given configuration.
   * On start, immediately derives error status from already-loaded organizations in
   * OrganizationsStore (no API hit). Subsequent interval ticks refetch the organizations
   * and re-derive the status.
   */
  startOrganizationStatusPoller(config: Partial<PollerConfig> = {}): void {
    if (this.$organizationStatusPollerActive) {
      this.logger.warn(
        '[DataPollerStore] Organization status poller is already active, skipping start'
      )
      return
    }

    this._initializeOrganizationsRecoveryReaction()

    this._setOrganizationStatusPollerConfig({
      intervalMs: config.intervalMs || 3600000,
      enabled: config.enabled !== false,
      ...config
    })

    this._setOrganizationStatusPollerActive(true)

    // Start actual polling immediately
    this._startActualPolling()
  }

  /**
   * Initializes cross-store synchronization for organizations recovery.
   * Safe to call repeatedly from app-level initialization.
   */
  initializeOrganizationStatusRecoverySync(): void {
    this._initializeOrganizationsRecoveryReaction()
  }

  /**
   * Stops the organization status poller
   */
  stopOrganizationStatusPoller(): void {
    this._stopActualPolling()
    this._setOrganizationStatusPollerActive(false)
    this._setOrganizationStatusPollerError(null)
  }

  /**
   * Manually triggers an organization status check by refetching organizations
   * and re-deriving error status from the updated data.
   */
  async checkOrganizationStatus(): Promise<OrganizationDomain.OrganizationStatusCheckResponse | null> {
    this._initializeOrganizationsRecoveryReaction()
    return this._refetchAndCheckOrganizationStatus()
  }

  /**
   * Cleans up timers and observers owned by this store.
   * Useful for test teardown and HMR disposal paths.
   */
  dispose(): void {
    this.stopOrganizationStatusPoller()

    if (this._organizationsRecoveryDisposer) {
      this._organizationsRecoveryDisposer()
      this._organizationsRecoveryDisposer = null
    }

    this._hasInitializedOrganizationsRecoveryReaction = false
  }

  /**
   * Updates the last successful organization status poll time
   */
  recordOrganizationStatusUpdate(): void {
    this._setOrganizationStatusPollerLastUpdate(new Date())
    this._setOrganizationStatusPollerError(null)
  }

  /**
   * Records an error from the organization status poller
   */
  recordOrganizationStatusError(error: string): void {
    this._setOrganizationStatusPollerError(error)
  }

  /**
   * Computed Properties
   */

  /**
   * Gets whether the organization status poller is currently enabled
   */
  @computed
  get isOrganizationStatusPollerEnabled(): boolean {
    return this.$organizationStatusPollerEnabled
  }

  /**
   * Gets whether the organization status poller is currently active
   */
  @computed
  get isOrganizationStatusPollerActive(): boolean {
    return this.$organizationStatusPollerActive
  }

  /**
   * Gets whether the organization status poller is currently loading
   */
  @computed
  get isOrganizationStatusPollerLoading(): boolean {
    return this.$organizationStatusPollerLoading
  }

  /**
   * Gets the current organization status poller interval in milliseconds
   */
  @computed
  get organizationStatusPollerInterval(): number {
    return this.$organizationStatusPollerInterval
  }

  /**
   * Gets the last update time for organization status polling
   */
  @computed
  get organizationStatusPollerLastUpdate(): Date | null {
    return this.$organizationStatusPollerLastUpdate
  }

  /**
   * Gets any current error from the organization status poller
   */
  @computed
  get organizationStatusPollerError(): string | null {
    return this.$organizationStatusPollerError
  }

  /**
   * Gets the current organization status data, derived reactively from loaded organizations.
   * Returns null until the organization store has loaded, so consumers can distinguish
   * "not yet known" from "known, no errors".
   */
  @computed
  get organizationStatusData(): OrganizationDomain.OrganizationStatusCheckResponse | null {
    // Access version so successful organizations/all load cycles always invalidate
    // and recompute this derived status, even if data references are reused.
    const evaluationVersion = this.$organizationStatusEvaluationVersion
    void evaluationVersion

    if (!this.stores.organizationsStore.hasLoaded) {
      return null
    }
    const organizations = this.stores.organizationsStore.allOrganizations ?? []
    const errorOrgs = organizations.filter(
      organization => organization.status === 'error'
    )

    return {
      hasErrors: errorOrgs.length > 0,
      errorCount: errorOrgs.length,
      totalOrganizations: organizations.length
    }
  }

  /**
   * Actions
   */

  /**
   * Updates the organization status poller configuration
   */
  @action
  private _setOrganizationStatusPollerConfig(config: PollerConfig): void {
    this.$organizationStatusPollerEnabled = config.enabled
    this.$organizationStatusPollerInterval = config.intervalMs
  }

  /**
   * Sets the active state of the organization status poller
   */
  @action
  private _setOrganizationStatusPollerActive(active: boolean): void {
    this.$organizationStatusPollerActive = active
  }

  /**
   * Sets the loading state of the organization status poller
   */
  @action
  private _setOrganizationStatusPollerLoading(loading: boolean): void {
    this.$organizationStatusPollerLoading = loading
  }

  /**
   * Updates the last update time for organization status polling
   */
  @action
  private _setOrganizationStatusPollerLastUpdate(date: Date | null): void {
    this.$organizationStatusPollerLastUpdate = date
  }

  /**
   * Sets the current error for organization status polling
   */
  @action
  private _setOrganizationStatusPollerError(error: string | null): void {
    this.$organizationStatusPollerError = error
  }

  @action
  private _bumpOrganizationStatusEvaluationVersion(): void {
    this.$organizationStatusEvaluationVersion += 1
  }

  /**
   * Private Methods
   */

  /**
   * Clears stale poller errors once organizations data has recovered via any
   * successful fetch path (poller, window focus, or other store-triggered refetch).
   */
  private _initializeOrganizationsRecoveryReaction(): void {
    if (this._hasInitializedOrganizationsRecoveryReaction) {
      return
    }

    this._organizationsRecoveryDisposer = reaction(
      () => ({
        hasLoaded: this.stores.organizationsStore.hasLoaded,
        isLoading: this.stores.organizationsStore.isLoading,
        organizationsError:
          this.stores.organizationsStore.organizationsDataError
      }),
      ({ hasLoaded, isLoading, organizationsError }, previousState) => {
        const hasRecoveredOrganizationsData =
          hasLoaded && !isLoading && !organizationsError
        const didCompleteSuccessfulOrganizationsLoad =
          hasRecoveredOrganizationsData && previousState?.isLoading === true

        if (didCompleteSuccessfulOrganizationsLoad) {
          this._bumpOrganizationStatusEvaluationVersion()
          this._setOrganizationStatusPollerLastUpdate(new Date())
        }

        if (
          hasRecoveredOrganizationsData &&
          this.$organizationStatusPollerError
        ) {
          this.logger.info(
            '[DataPollerStore] Clearing stale organization status poller error after data recovery'
          )
          this._setOrganizationStatusPollerError(null)
        }
      }
    )

    this._hasInitializedOrganizationsRecoveryReaction = true
  }

  /**
   * Refetches organizations from OrganizationsStore.
   * organizationStatusData updates automatically via its @computed getter.
   */
  private async _refetchAndCheckOrganizationStatus(): Promise<OrganizationDomain.OrganizationStatusCheckResponse | null> {
    this._setOrganizationStatusPollerLoading(true)
    this._setOrganizationStatusPollerError(null)
    try {
      await this.stores.organizationsStore.refetchOrganizations()
      this.recordOrganizationStatusUpdate()
      return this.organizationStatusData
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error'
      this.recordOrganizationStatusError(errorMessage)
      this.logger.error(
        '[DataPollerStore] Organization status check failed:',
        errorMessage
      )
      throw error
    } finally {
      this._setOrganizationStatusPollerLoading(false)
    }
  }

  /**
   * Starts the actual polling timer.
   * organizationStatusData is a @computed from OrganizationsStore so the initial
   * state is already correct — just record the timestamp and start the refetch interval.
   */
  private _startActualPolling(): void {
    if (this._organizationStatusTimer) {
      this.logger.warn(
        '[DataPollerStore] Organization status poller is already running, skipping start'
      )
      return
    }

    // Record initial check time (data already derived from loaded orgs)
    this.recordOrganizationStatusUpdate()

    // Set up interval to refetch organizations
    this._organizationStatusTimer = window.setInterval(() => {
      this._refetchAndCheckOrganizationStatus().catch(() => {
        this.logger.error(
          '[DataPollerStore] Organization status check failed during polling'
        )
      })
    }, this.$organizationStatusPollerInterval)
  }

  /**
   * Stops the actual polling timer
   */
  private _stopActualPolling(): void {
    if (this._organizationStatusTimer) {
      window.clearInterval(this._organizationStatusTimer)
      this._organizationStatusTimer = null
    }
  }
}
