import { action, computed, makeObservable, observable } from 'mobx'
import { getExceptionMessage } from '@/library-common-resources/errors/exceptions'
import { isFetchClientError } from '@/library-common-resources/http'
import { isDefined } from '@/library-common-resources/utils/predicates'
import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { OrganizationEntity } from '@/src/entities/OrganizationEntity'
import { OrganizationsLoadFailedError } from '@/src/errors/OrganizationsLoadFailedError'
import { BaseStore } from '@/src/stores/BaseStore'
import { refreshV2GridsForOrganizationChange } from '@/src/stores/ClaimFlowV2/v2GridOrganizationScope'
import { LoaderStore } from '@/src/stores/LoaderStore'
import type { RootStore } from '@/src/stores/RootStore'
import {
  ORGANIZATION_IDS_PARAM_KEY,
  parseOrganizationIdsParam,
  serializeOrganizationIdsParam
} from '@/src/utils/organizationIdsSearchParam'

const LOCAL_STORAGE_KEY = 'orgs'

// Where the active selection originated. URL-sourced selections take precedence over
// preferences and must never be written back to localStorage until the user changes them.
type SelectionSource = 'url' | 'prefs'

interface LocalState {
  ids: string[] | null
}

/**
 * Runtime guard for the persisted localStorage payload, so parsed JSON is
 * validated instead of asserted before it reaches store state.
 */
function isLocalState(value: unknown): value is LocalState {
  if (typeof value !== 'object' || value === null) return false

  if (!('ids' in value)) return false

  const { ids } = value

  return (
    ids === null ||
    (Array.isArray(ids) && ids.every(id => typeof id === 'string'))
  )
}

interface OrganizationsInitOptions {
  throwOnFailure?: boolean
}

/**
 * Store for managing organization filter state with localStorage and URL persistence
 */
export class OrganizationsStore extends BaseStore {
  @observable private $ids: string[] | null = null
  @observable
  private $allOrganizations: OrganizationDomain.OrganizationsSummaryGetResponse | null =
    null
  @observable private $isLoading: boolean = false
  @observable private $hasLoaded: boolean = false
  @observable private $organizationsDataError: Error | null = null
  // Origin of the current selection; URL-sourced selections are not persisted to prefs.
  @observable private $selectionSource: SelectionSource = 'prefs'

  // General loader for organization data operations
  public loader = new LoaderStore(this.rootStore)
  // Specific loader for the first time load
  public initialLoader = new LoaderStore(this.rootStore)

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
    this.initialLoader.setIsLoading(true)
  }

  /**
   * Public Methods
   */
  /**
   * Initialize the store by loading organization data and state from URL/localStorage
   * Can be called multiple times safely - will only initialize once
   */
  async init(options: OrganizationsInitOptions = {}): Promise<void> {
    const initOptions: Required<OrganizationsInitOptions> = {
      throwOnFailure: options.throwOnFailure ?? false
    }

    // If already initialized (successfully) and no error, return early
    if (this.$hasLoaded && !this.$organizationsDataError) {
      this.logger.info('OrganizationsStore: Already initialized, skipping')
      return
    }

    if (this._initPromise) {
      this.logger.info(
        'OrganizationsStore: Initialization already in progress, awaiting existing promise'
      )
      return this._initPromise
    }

    // Create and store the init promise
    this._initPromise = this._performInit(initOptions)

    try {
      await this._initPromise
    } catch (e) {
      this.logger.error('OrganizationsStore: Initialization failed:', e)
      throw e
    } finally {
      // Clear the promise when done
      this._initPromise = null
    }
  }

  /**
   * Performs the actual initialization
   */
  private async _performInit(
    options: Required<OrganizationsInitOptions>
  ): Promise<void> {
    await this._loadOrganizationsForInit(options)

    // The URL takes precedence over saved preferences. When `organizationIds` is absent,
    // fall back to localStorage preferences (the previous default behavior).
    this._loadStateFromURLParams() || this._loadStateFromLocalStorage()
  }

  /**
   * Encodes the exact applied organization selection into the given params, for share links
   * and PDF/print exports. These must reproduce the current view independent of preferences:
   * a headless PDF renderer (and a share recipient) have no access to the user's saved
   * preferences, so the effective org filter always travels in the URL — partial selection →
   * `organizationIds=a,b`; all organizations → `organizationIds=`.
   */
  saveStateAsURLParam(params: URLSearchParams): void {
    params.set(
      ORGANIZATION_IDS_PARAM_KEY,
      serializeOrganizationIdsParam(this.ids, true) ?? ''
    )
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
   * Whether organization data loading has completed (success or failure on initial load).
   * True once `init()` has run to completion — prevents re-entry loops in reactive contexts.
   */
  @computed
  get hasOrganizationLoadCompleted(): boolean {
    return this.$hasLoaded
  }

  /**
   * Alias for hasOrganizationLoadCompleted, kept for API compatibility.
   */
  @computed
  get hasLoaded(): boolean {
    return this.$hasLoaded
  }

  /**
   * Whether organization data is currently being loaded
   */
  @computed
  get isLoading(): boolean {
    return this.$isLoading
  }

  /**
   * Get all organizations as entities, sorted alphabetically by name (case-insensitive).
   * Sorting is a presentation concern owned here so every consumer gets a consistent order.
   * The `@computed` decorator caches the result until `$allOrganizations`
   * changes, so the sort and entity projection only run on actual data changes.
   */
  @computed
  get allOrganizations(): OrganizationEntity[] | null {
    return (
      this.$allOrganizations
        ?.slice()
        .sort((a, b) =>
          a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
        )
        .map(organization => this._createOrganizationEntity(organization)) ??
      null
    )
  }

  /**
   * Map of organization ID → configured organization entity for O(1) lookups.
   * Built from the raw (unsorted) observable to avoid the sort cost incurred
   * by `allOrganizations`.
   *
   * An empty map has three distinct causes:
   *   1. Data has not yet loaded (`$allOrganizations` is null / `hasOrganizationLoadCompleted` is false).
   *   2. The system has no organizations (successful load of an empty list).
   *   3. Initial load failed (`_updateOrganizations()` sets `$allOrganizations` to `[]`).
   *
   * Consumers that need to distinguish "not loaded" from "loaded-but-empty" should
   * check `hasOrganizationLoadCompleted` alongside this map.
   */
  @computed
  get organizationById(): ReadonlyMap<string, OrganizationEntity> {
    const orgs = this.$allOrganizations
    if (!orgs) return new Map()
    return new Map(
      orgs.map(org => [org.id, this._createOrganizationEntity(org)])
    )
  }

  @computed
  get organizationsDataError(): Error | null {
    return this.$organizationsDataError
  }

  /**
   * Actions
   */

  /**
   * Sets the organization IDs from a user-initiated change.
   * Persists to preferences, switches the active source back to preferences, and removes any
   * `organizationIds` URL param so the URL no longer overrides the user's choice.
   */
  @action
  setIds(value: string[] | null): void {
    this.logger.debug('Setting organization filter IDs to:', value)

    // First set the IDs without saving
    this._setIdsWithoutSave(value)

    // Persist to localStorage
    this._saveToLocalStorage()

    // A user change always supersedes any URL-driven selection.
    this.$selectionSource = 'prefs'

    this._removeOrganizationIdsFromUrl()
  }

  /**
   * Creates a configured organization entity from raw organization data.
   * Centralizes contextual projection logic so consumers don't need to know
   * about version-dependent organization massaging.
   */
  private _createOrganizationEntity(
    organization: OrganizationDomain.OrganizationSummaryGetResponse
  ): OrganizationEntity {
    return OrganizationEntity.fromApiData(organization)
  }

  /**
   * Updates selected organization IDs from a picker selection event.
   * Guards against spurious clears emitted by the design system component during
   * loading lifecycles so that in-progress refetches never wipe the user's selection.
   */
  @action
  setSelectedIds(selectedItems: ReadonlyArray<OrganizationEntity>): void {
    const newIds = selectedItems.map(item => item.id)
    // `this.ids` intentionally uses the computed getter, which returns raw $ids during
    // loading (bypassing filtering) to preserve the user's visible selection.
    const isClearing = newIds.length === 0 && (this.ids ?? []).length > 0

    if (isClearing && this.$isLoading) {
      this.logger.debug(
        'OrganizationsStore: ignoring selection clear during data operations'
      )
      return
    }

    this.setIds(newIds)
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
      now - this._lastFetchTime >= OrganizationsStore.REFETCH_BUFFER_MS

    if (!mustRefetch) {
      if (this.environment.config.DEBUG) {
        const lastFetchString = this._lastFetchTime
          ? `${Math.floor((now - this._lastFetchTime) / 1000)}s ago`
          : 'never'
        this.logger.info(
          `OrganizationsStore: Window gained focus, but skipping refetch (last fetch was ${lastFetchString}`
        )
      }
      return
    }

    this.logger.info(
      'OrganizationsStore: Window gained focus, refetching organizations (last fetch:',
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
   * Loads organizations for initialization and optionally escalates failures.
   * Deliberately makes a single attempt — no retries. A failed initial load
   * should surface immediately as an error state rather than leaving the UI
   * in a misleading intermediate state while retries run.
   */
  private async _loadOrganizationsForInit(
    options: Required<OrganizationsInitOptions>
  ): Promise<void> {
    await this._fetchAllOrganizations(false)

    if (options.throwOnFailure && this.$organizationsDataError) {
      throw new OrganizationsLoadFailedError(
        this.$organizationsDataError.message
      )
    }
  }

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
        'OrganizationsStore: Fetch already in progress, awaiting existing fetch.'
      )
      return this._fetchPromise
    }

    // Create and store the fetch promise
    this._fetchPromise = this._performFetch(preserveOrgsOnError)

    try {
      await this._fetchPromise
    } catch (e) {
      this.logger.error('OrganizationsStore: Fetch failed:', e)
      throw e
    } finally {
      // Clear the promise when done so subsequent calls can start a new fetch
      this._fetchPromise = null
    }
  }

  /**
   * Performs the actual fetch operation
   */
  private async _performFetch(preserveOrgsOnError: boolean): Promise<void> {
    this.logger.info('OrganizationsStore: Starting fetch of organization data')
    this.setOrganizationsDataError(null)
    this._setIsLoading(true)
    try {
      const allOrgs = await this.environment.restService.getOrganizationList()
      this._updateOrganizations(allOrgs)
      // Track successful fetch time
      this._lastFetchTime = Date.now()
      // Mark load complete on success (always safe to set)
      this._setHasLoaded(true)
    } catch (error) {
      if (isFetchClientError(error) && error.response?.status === 401) {
        this.logger.warn(
          'OrganizationsStore: Unauthorized while loading organizations, clearing authenticated session'
        )
        this._lastFetchTime = null
        this._updateOrganizations()
        this._setHasLoaded(false)
        this.setOrganizationsDataError(null)
        this.stores.userStore.handleUnauthorizedAuthenticatedRequest()
        return
      }

      this.logger.error('Failed to load organization data:', error)

      // If preserveOrgsOnError is false, update $allOrganizations to an empty array by passing undefined - this will hide the KPI widgets. This is useful on initial load failures.
      if (!preserveOrgsOnError) this._updateOrganizations()
      this.setOrganizationsDataError(new Error(getExceptionMessage(error)))
      // Mark load complete on initial-load failure too, so `hasOrganizationLoadCompleted`
      // becomes true and prevents infinite re-entry in reactive contexts (e.g. useEffect).
      // Refetch failures intentionally leave $hasLoaded unchanged — it was already true.
      if (!preserveOrgsOnError) this._setHasLoaded(true)
    } finally {
      this.logger.info(
        'OrganizationsStore: Fetch of organization data complete'
      )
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
    // Release the app-wide initial gate (AuthorizedLayout) only when the first
    // load did not error. On a failed initial load the full-page error boundary
    // replaces the app; keeping the gate up prevents routes from mounting (and
    // re-fetching) in the window between the failure and the boundary rendering.
    if (
      value === false &&
      this.initialLoader.isLoading &&
      !this.$organizationsDataError
    ) {
      this.initialLoader.setIsLoading(false)
    }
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

      // Never leak a URL-sourced selection into preferences; the URL stays authoritative
      // until the user explicitly changes the filter.
      if (this.$selectionSource !== 'url') {
        this._saveToLocalStorage()
      }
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
   * Load state from the `organizationIds` URL search param.
   * Returns false when the param is absent so init can fall back to preferences.
   * The param is intentionally left in the URL (it is the shareable contract) and the
   * resulting selection is not persisted to preferences until the user changes it.
   */
  private _loadStateFromURLParams(): boolean {
    const urlParams = new URLSearchParams(window.location.search)
    const parsed = parseOrganizationIdsParam(
      urlParams.get(ORGANIZATION_IDS_PARAM_KEY)
    )

    if (parsed.kind === 'absent') {
      return false
    }

    if (parsed.kind === 'all') {
      this._setIdsWithoutSave(null)
      this._markSelectionFromUrl()
      return true
    }

    this._setIdsWithoutSave(parsed.ids)
    this._markSelectionFromUrl()
    return true
  }

  /**
   * Marks the active selection as URL-sourced so it isn't persisted back to preferences.
   */
  @action
  private _markSelectionFromUrl(): void {
    this.$selectionSource = 'url'
  }

  /**
   * Removes the `organizationIds` param from the URL via the router, only when present,
   * so a user-driven change drops the URL override without churning history otherwise.
   *
   * The key is set to `undefined` (rather than omitted) so it stays present in the
   * navigation's search output: that defeats the root `retainSearchParams` middleware
   * (which would otherwise copy the current value forward), and TanStack serializes the
   * `undefined` value out of the URL.
   */
  private _removeOrganizationIdsFromUrl(): void {
    const currentLocation = this.router.state.location

    if (!(ORGANIZATION_IDS_PARAM_KEY in currentLocation.search)) {
      return
    }

    void this.router.navigate({
      to: currentLocation.pathname,
      replace: true,
      search: prev => ({ ...prev, [ORGANIZATION_IDS_PARAM_KEY]: undefined })
    })
  }

  /**
   * Load state from localStorage
   */
  private _loadStateFromLocalStorage(): boolean {
    const stored = localStorage.getItem(LOCAL_STORAGE_KEY)

    if (stored) {
      try {
        const parsed: unknown = JSON.parse(stored)

        if (isLocalState(parsed)) {
          return this._loadStateFromState(parsed)
        }

        this.logger.warn(
          'Ignoring malformed stored state from localStorage:',
          stored
        )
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
    // v2 grids are server-scoped to the global org picker the same way v1 is; re-run them.
    refreshV2GridsForOrganizationChange(stores)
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
