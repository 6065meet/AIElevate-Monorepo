import { action, computed, makeObservable, observable } from 'mobx'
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
  @observable
  private $organizationStatusData: OrganizationDomain.OrganizationStatusCheckResponse | null =
    null
  @observable private $organizationStatusPollerLoading: boolean = false

  private _organizationStatusTimer: number | null = null
  private _currentRequest: OrganizationDomain.OrganizationStatusCheckRequest =
    {}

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
   * Starts the organization status poller with the given configuration
   */
  startOrganizationStatusPoller(
    config: Partial<PollerConfig> = {},
    request: OrganizationDomain.OrganizationStatusCheckRequest = {}
  ): void {
    if (this.$organizationStatusPollerActive) {
      return
    }

    this._currentRequest = request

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
   * Stops the organization status poller
   */
  stopOrganizationStatusPoller(): void {
    this._stopActualPolling()
    this._setOrganizationStatusPollerActive(false)
    this._setOrganizationStatusPollerError(null)
  }

  /**
   * Manually triggers an organization status check
   */
  async checkOrganizationStatus(
    request: OrganizationDomain.OrganizationStatusCheckRequest = {}
  ): Promise<OrganizationDomain.OrganizationStatusCheckResponse | null> {
    this._setOrganizationStatusPollerLoading(true)
    this._setOrganizationStatusPollerError(null)

    try {
      const response =
        await this.rootStore.environment.restService.getOrganizationStatusCheck(
          request
        )
      this._setOrganizationStatusData(response)
      this.recordOrganizationStatusUpdate()
      return response
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error'
      this.recordOrganizationStatusError(errorMessage)
      throw error
    } finally {
      this._setOrganizationStatusPollerLoading(false)
    }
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
   * Gets the current organization status data
   */
  @computed
  get organizationStatusData(): OrganizationDomain.OrganizationStatusCheckResponse | null {
    return this.$organizationStatusData
  }

  /**
   * Gets the default organization status check request
   */
  @computed
  get defaultOrganizationStatusRequest(): OrganizationDomain.OrganizationStatusCheckRequest {
    return {}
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

  /**
   * Sets the organization status data
   */
  @action
  private _setOrganizationStatusData(
    data: OrganizationDomain.OrganizationStatusCheckResponse | null
  ): void {
    this.$organizationStatusData = data
  }

  /**
   * Private Methods
   */

  /**
   * Starts the actual polling timer
   */
  private _startActualPolling(): void {
    if (this._organizationStatusTimer) {
      return
    }

    // Immediately fetch once
    this.checkOrganizationStatus(this._currentRequest).catch(() => {
      // Error is already handled in checkOrganizationStatus
    })

    // Set up interval
    this._organizationStatusTimer = window.setInterval(() => {
      this.checkOrganizationStatus(this._currentRequest).catch(() => {
        // Error is already handled in checkOrganizationStatus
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
