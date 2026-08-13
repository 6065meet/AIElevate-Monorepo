import { action, computed, makeObservable, observable } from 'mobx'
import { isDefined } from '@/library-common-resources/utils/predicates'
import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { BaseStore } from '@/src/stores/BaseStore'
import { LoaderStore } from '@/src/stores/LoaderStore'
import type { RootStore } from '@/src/stores/RootStore'

const LOCAL_STORAGE_KEY = 'orgs'
const URL_PARAM_KEY = LOCAL_STORAGE_KEY

interface LocalState {
  ids: string[] | null
}

/**
 * Store for managing organization filter state with localStorage and URL persistence
 */
export class OrganizationFilterStore extends BaseStore {
  @observable private $ids: string[] | null = null
  @observable
  private $allOrganizations: OrganizationDomain.OrganizationsSummaryGetResponse | null =
    null
  @observable private $isLoading: boolean = false
  @observable private $hasLoaded: boolean = false
  @observable private $organizationsDataError: Error | null = null

  public loader = new LoaderStore(this.rootStore)

  private _fetchPromise: Promise<void> | null = null
  private _lastFetchTime: number | null = null
  private _initPromise: Promise<void> | null = null
  private static readonly REFETCH_BUFFER_MS = 5 * 60 * 1000 // 5 minutes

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
   * Initialize the store by loading organization data and state from URL/localStorage
   * Can be called multiple times safely - will only initialize once
   */
  async init(): Promise<void> {
    // If already initialized (successfully) and no error, return early
    if (this.hasOrganizationLoadCompleted && !this.$organizationsDataError) {
      this.logger.info('OrganizationFilterStore: Already initialized, skipping')
      return
    }

    if (this._initPromise) {
      this.logger.info(
        'OrganizationFilterStore: Initialization already in progress, awaiting existing promise'
      )
      return this._initPromise
    }

    // Create and store the init promise
    this._initPromise = this._performInit()

    try {
      await this._initPromise
    } finally {
      // Clear the promise when done
      this._initPromise = null
    }
  }

  /**
   * Performs the actual initialization
   */
  private async _performInit(): Promise<void> {
    // Initialize organization data
    await this._fetchAllOrganizations(false)

    // Load the state first. If it's in the url, use that, otherwise try local storage
    this._loadStateFromURLParams() || this._loadStateFromLocalStorage()
  }

  /**
   * Convert current state to base64 string
   */
  toBase64(): string {
    const state = {
      ids: this.ids
    }
    return btoa(JSON.stringify(state))
  }

  /**
   * Load state from base64 string
   */
  fromBase64(base64: string): boolean {
    if (!base64) {
      this.logger.warn('No base64 string provided to fromBase64')
      return false
    }

    try {
      const decoded = atob(base64)
      return this._loadStateFromState(JSON.parse(decoded) as LocalState)
    } catch (e) {
      this.logger.warn('Failed to parse stored state from base64:', e)
    }

    return false
  }

  /**
   * Save current state as URL parameter
   */
  saveStateAsURLParam(params: URLSearchParams): void {
    params.set(URL_PARAM_KEY, this.toBase64())
  }

  /**
   * Computed Properties
   */

  /**
   * Gets the organization IDs
   * Only filters out invalid IDs when we're not refetching to preserve selections during refresh
   */
  @computed
  get ids(): string[] | null {
    // If we're currently loading, return raw IDs to preserve selections during the process
    if (this.$isLoading) {
      return this.$ids
    }

    // Otherwise, filter out invalid IDs as usual
    return this._filterOutInvalidOrganizationIds(this.$ids)
  }

  /**
   * Whether any organizations are available in the system
   */
  @computed
  get hasOrganizations(): boolean {
    return !!this.$allOrganizations && this.$allOrganizations.length > 0
  }

  /**
   * Whether organization data loading has completed
   */
  @computed
  get hasOrganizationLoadCompleted(): boolean {
    return this.$allOrganizations !== null
  }

  /**
   * Whether organization data is currently being loaded
   */
  @computed
  get isLoading(): boolean {
    return this.$isLoading
  }

  /**
   * Whether organization data has been loaded at least once
   */
  @computed
  get hasLoaded(): boolean {
    return this.$hasLoaded
  }

  /**
   * Get all organizations data
   */
  @computed
  get allOrganizations(): OrganizationDomain.OrganizationsSummaryGetResponse | null {
    return this.$allOrganizations
  }

  @computed
  get organizationsDataError(): Error | null {
    return this.$organizationsDataError
  }

  /**
   * Actions
   */

  /**
   * Sets the organization IDs
   */
  @action
  setIds(value: string[] | null): void {
    this.logger.info('Setting organization filter IDs to:', value)

    // First set the IDs without saving
    this._setIdsWithoutSave(value)

    // Persist to localStorage
    this._saveToLocalStorage()
  }

  /**
   * Refetch organization data from the server
   * This can be called after CRUD operations to keep the store up to date
   * Check isLoading to see if a refetch is in progress, if so await that instead of calling again
   */
  async refetchOrganizations(): Promise<void> {
    return await this._fetchAllOrganizations(true)
  }

  /**
   * Handle window focus event with buffering to prevent excessive refetches
   * Only refetches if more than 5 minutes have passed since the last fetch
   */
  handleWindowFocus(): void {
    const now = Date.now()
    // If we've never fetched, or it's been more than 5 minutes since the last fetch
    const mustRefetch =
      this._lastFetchTime === null ||
      now - this._lastFetchTime >= OrganizationFilterStore.REFETCH_BUFFER_MS

    if (!mustRefetch) {
      if (this.environment.config.DEBUG) {
        const lastFetchString = this._lastFetchTime
          ? `${Math.floor((now - this._lastFetchTime) / 1000)}s ago`
          : 'never'
        this.logger.info(
          `OrganizationFilterStore: Window gained focus, but skipping refetch (last fetch was ${lastFetchString}`
        )
      }
      return
    }

    this.logger.info(
      'OrganizationFilterStore: Window gained focus, refetching organizations (last fetch:',
      this._lastFetchTime
        ? new Date(this._lastFetchTime).toISOString()
        : 'never',
      ')'
    )
    // this is a fire-and-forget operation
    this.refetchOrganizations()
  }

  /**
   * Private Methods
   */

  /**
   * Fetches all organizations from the server with deduplication logic.
   * If a fetch is already in progress, returns the existing promise instead of starting a new fetch.
   */
  private async _fetchAllOrganizations(
    preserveOrgsOnError: boolean
  ): Promise<void> {
    // If a fetch is already in progress, return the existing promise
    if (this._fetchPromise) {
      this.logger.info(
        'OrganizationFilterStore: Fetch already in progress, awaiting existing fetch.'
      )
      return this._fetchPromise
    }

    // Create and store the fetch promise
    this._fetchPromise = this._performFetch(preserveOrgsOnError)

    try {
      await this._fetchPromise
    } finally {
      // Clear the promise when done so subsequent calls can start a new fetch
      this._fetchPromise = null
    }
  }

  /**
   * Performs the actual fetch operation
   */
  private async _performFetch(preserveOrgsOnError: boolean): Promise<void> {
    this.setOrganizationsDataError(null)
    this._setIsLoading(true)
    try {
      const allOrgs = await this.environment.restService.getOrganizationList()
      this._updateOrganizations(allOrgs)
      // Track successful fetch time
      this._lastFetchTime = Date.now()
      this._setHasLoaded(true)
    } catch (error) {
      this.logger.error('Failed to load organization data:', error)

      // If preserveOrgsOnError is false, update $allOrganizations to an empty array by passing undefined - this will hide the KPI widgets. This is useful on initial load failures.
      if (!preserveOrgsOnError) this._updateOrganizations()
      this.setOrganizationsDataError(
        error instanceof Error ? error : new Error(String(error))
      )
    } finally {
      this._setIsLoading(false)
    }
  }

  @action
  private _setAllOrganizations(
    organizations: OrganizationDomain.OrganizationsSummaryGetResponse
  ): void {
    this.$allOrganizations = organizations
  }

  /**
   * Sets the loading state for organization data
   */
  @action
  private _setIsLoading(value: boolean): void {
    this.$isLoading = value
    this.loader.setIsLoading(value)
  }

  /**
   * Sets the hasLoaded state
   */
  @action
  private _setHasLoaded(value: boolean): void {
    this.$hasLoaded = value
  }

  /**
   * Update the list of organizations and clean up invalid organization IDs
   */
  private _updateOrganizations(
    organizationData?: OrganizationDomain.OrganizationsSummaryGetResponse
  ): void {
    this._setAllOrganizations(organizationData || [])
    // Clean up any invalid organization IDs after organizations are loaded
    this._cleanInvalidOrganizationIds()
  }

  /**
   * Update organizations error state
   */
  @action
  private setOrganizationsDataError(error: Error | null): void {
    this.loader.setError(error)
    this.$organizationsDataError = error
  }

  /**
   * Clean up any organization IDs that are not in the list of valid organizations
   */
  @action
  private _cleanInvalidOrganizationIds(): void {
    // Only clean if we have both organization data and current IDs
    if (!this.$allOrganizations || !this.$ids) {
      return
    }

    // Filter out any IDs that are not in the valid organizations list
    const cleanedIds = this._filterOutInvalidOrganizationIds(this.$ids) || []

    // Only update if the list has changed
    if (cleanedIds.length !== this.$ids.length) {
      const removedIds = this.$ids.filter(id => !cleanedIds.includes(id))
      this.logger.warn(
        `Cleaned organization filter IDs: removed ${removedIds.length} invalid organization(s): ${removedIds}`
      )
      this._setIdsWithoutSave(cleanedIds.length > 0 ? cleanedIds : null)

      // Save the cleaned state to localStorage
      this._saveToLocalStorage()
    }
  }

  /**
   * Filter out invalid organization IDs that are not in the list of all organizations
   */
  private _filterOutInvalidOrganizationIds(
    ids: string[] | null
  ): string[] | null {
    if (!this.$allOrganizations || !ids) {
      return ids
    }

    const validOrgIds = new Set(
      this.$allOrganizations
        .map(org => org.id)
        .filter((id): id is string => isDefined(id))
    )

    const hasInvalidIds = ids.some(id => !validOrgIds.has(id))

    if (hasInvalidIds) {
      this.logger.warn(
        `Filtering organization IDs. Input IDs: ${JSON.stringify(ids)}, Valid IDs: ${JSON.stringify(Array.from(validOrgIds))}, Has invalid IDs: ${hasInvalidIds}`
      )
    }

    return ids.filter(id => validOrgIds.has(id))
  }

  /**
   * Load state from URL parameters
   */
  private _loadStateFromURLParams(): boolean {
    const urlParams = new URLSearchParams(window.location.search)
    const base64 = urlParams.get(URL_PARAM_KEY)

    if (base64 && this.fromBase64(base64)) {
      urlParams.delete(URL_PARAM_KEY)
      const urlParametersString = urlParams.toString()
      const newUrl = `${window.location.pathname}${urlParametersString ? '?' : ''}${urlParametersString}`
      window.history.replaceState({}, '', newUrl)
      return true
    }

    return false
  }

  /**
   * Load state from localStorage
   */
  private _loadStateFromLocalStorage(): boolean {
    const stored = localStorage.getItem(LOCAL_STORAGE_KEY)

    if (stored) {
      try {
        return this._loadStateFromState(JSON.parse(stored) as LocalState)
      } catch (e) {
        this.logger.warn('Failed to parse stored state from localStorage:', e)
      }
    }

    return false
  }

  /**
   * Load state from state object
   */
  private _loadStateFromState(state: LocalState): boolean {
    this._setIdsWithoutSave(state.ids)
    return true
  }

  /**
   * Sets the organization IDs without saving to localStorage (for initial loading)
   */
  @action
  private _setIdsWithoutSave(value: string[] | null): void {
    const oldValue = this.$ids
    const newValue = value ? [...value] : null
    const hasChanged = JSON.stringify(oldValue) !== JSON.stringify(newValue)

    if (!hasChanged) return

    // Create a new array to ensure we don't have reference issues
    this.$ids = newValue
    const stores = this.stores
    stores.claimFlowStore.onOrganizationFilterChange()
  }

  /**
   * Save current state to localStorage
   */
  private _saveToLocalStorage(): void {
    const state = {
      ids: this.ids
    }
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state))
  }

  /**
   * Static Methods
   */
}
