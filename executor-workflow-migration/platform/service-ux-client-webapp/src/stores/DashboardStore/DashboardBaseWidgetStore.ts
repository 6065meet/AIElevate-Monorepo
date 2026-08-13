import { action, computed, makeObservable, observable } from 'mobx'
import type { DashboardDomain } from '@/library-common-resources/validators/domains/Dashboard'
import { BaseStore } from '@/src/stores/BaseStore'
import type { RootStore } from '@/src/stores/RootStore'

type WidgetId =
  | DashboardDomain.Kpi
  | 'welcome'
  | 'denial_codes'
  | 'denial_codes_by_payer'
  | 'denied_claims_expanded'
  | 'top_payers'

interface DashboardBaseWidgetStoreOptions {
  id: WidgetId
  operation?: string
  chartType?: string
  groupSeriesBy?: string
  sortOn?: string
  sortDirection?: string
}

/**
 * Base class for dashboard widget stores with data loading and error handling
 */
export abstract class DashboardBaseWidgetStore<
  TRequest,
  TEntity,
  TStoreOptions extends DashboardBaseWidgetStoreOptions
> extends BaseStore<TStoreOptions> {
  @observable protected $id: WidgetId
  @observable protected $request?: TRequest
  @observable protected $loadAttempts: number = 0
  @observable protected $isLoading: boolean = false
  @observable protected $error: unknown | null = null
  @observable protected $entity: TEntity | null = null

  protected abstract _createRequest(): TRequest
  protected abstract _fetchWidgetData(request: TRequest): Promise<TEntity>

  private _debouncedLoadTimeoutId: ReturnType<typeof setTimeout> | null = null

  constructor(rootStore: RootStore, options: TStoreOptions) {
    super(rootStore, options)
    this.$id = options.id

    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Cleanup method to dispose of resources
   */
  dispose(): void {
    // Clear any pending debounced load timeout
    if (this._debouncedLoadTimeoutId !== null) {
      clearTimeout(this._debouncedLoadTimeoutId)
      this._debouncedLoadTimeoutId = null
    }
  }

  /**
   * Gets the widget title from translations
   */
  getTitle() {
    return this.t(`${this.translationNS}.title`)
  }

  /**
   * Gets the date range display string
   */
  getDateRangeForDisplay(): string {
    return this.rootStore.stores.dashboardStore.getDateRangeForDisplay()
  }

  /**
   * Shorthand to access the UNTYPED t function
   * Goal is to remove the usage of this
   */
  get tUnsafe() {
    return this.rootStore.i18nHelpers.tUnsafe
  }

  /**
   * Gets the widget description from translations
   */
  getDescription(defaultValue?: string): string {
    const key = `${this.translationNS}.description`
    if (!this.tExists(key)) return defaultValue || ''
    return this.tUnsafe(key)
  }

  /**
   * Return true in implementations if data has loaded but we have detected that there isn't enough data to display the widget
   * Note: No @computed here to allow overrides in subclasses.
   */
  get noDataToDisplayYet(): boolean {
    return false
  }

  /**
   * Load all widget data, keeping track of errors and isLoading
   */
  async load(): Promise<void> {
    const newRequest = this._createRequest()

    this.setRequest(newRequest)
    this._startLoading()

    try {
      const data = await this._fetchWidgetData(newRequest)
      this.setEntity(data)
    } catch (error: unknown) {
      this.setError(error)
    } finally {
      this._stopLoading()
    }
  }

  /**
   * Computed Properties
   */

  /**
   * Gets whether organizations are available
   */
  @computed
  get hasOrganizations(): boolean {
    return this.rootStore.stores.organizationFilterStore.hasOrganizations
  }

  /**
   * Gets the test ID for the widget
   */
  @computed
  get testId(): string {
    return `${this.$id}_widget`
  }

  /**
   * Gets the widget ID
   */
  @computed
  get id(): string {
    return this.$id
  }

  /**
   * Gets the widget data
   */
  @computed
  get entity(): TEntity | null {
    return this.$entity
  }

  /**
   * Gets the number of load attempts
   */
  @computed
  get loadAttempts(): number {
    return this.$loadAttempts
  }

  /**
   * Gets the loading state
   */
  @computed
  get isLoading(): boolean {
    return this.$isLoading
  }

  /**
   * Gets the error
   */
  @computed
  get error(): unknown | null {
    return this.$error
  }

  /**
   * Gets the error as a string
   */
  @computed
  get errorAsString(): string {
    if (!this.$error) return ''
    return this.$error instanceof Error
      ? this.$error.message
      : String(this.$error)
  }

  /**
   * Gets the translation namespace
   */
  @computed
  protected get translationNS() {
    return `routes.dashboard.widget.${this.$id}` as const
  }

  /**
   * Actions
   */

  /**
   * Debounced version of load to prevent multiple rapid calls
   */
  @action
  debouncedLoad(): void {
    // Clear any existing timeout
    if (this._debouncedLoadTimeoutId !== null) {
      clearTimeout(this._debouncedLoadTimeoutId)
      this._debouncedLoadTimeoutId = null
    }

    // Set a new timeout to load after a short delay
    this._debouncedLoadTimeoutId = setTimeout(() => {
      this._debouncedLoadTimeoutId = null
      this.load()
    }, 300)
  }

  /**
   * Sets the error state
   */
  @action
  setError(error: unknown): void {
    this.$error = error
  }

  /**
   * Sets the request
   */
  @action
  setRequest(request: TRequest): void {
    this.$request = request
  }

  /**
   * Sets the entity
   */
  @action
  setEntity(entity: TEntity): void {
    this.$entity = entity
  }

  /**
   * Private Methods
   */

  /**
   * Starts the loading process
   */
  @action
  protected _startLoading(): void {
    this.$loadAttempts += 1
    this.$isLoading = true
    this.$error = null
  }

  /**
   * Stops the loading process
   */
  @action
  protected _stopLoading(): void {
    this.$isLoading = false
  }

  /**
   * Static Methods
   */
}
