import { action, computed, makeObservable, observable } from 'mobx'
import { isDefined } from '@/library-common-resources/utils/predicates'
import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { BaseStore } from '@/src/stores/BaseStore'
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
  @observable private $isOrganizationsDataLoading: boolean = false
  @observable private $isRefetching: boolean = false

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
   */
  async init(): Promise<void> {
    // Initialize organization data
    await this._initializeOrganizationData()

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
      console.warn('No base64 string provided to fromBase64')
      return false
    }

    try {
      const decoded = atob(base64)
      return this._loadStateFromState(JSON.parse(decoded) as LocalState)
    } catch (e) {
      console.warn('Failed to parse stored state from base64:', e)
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
    // If we're currently refetching, return raw IDs to preserve selections during the process
    if (this.$isRefetching) {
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
  get isOrganizationsDataLoading(): boolean {
    return this.$isOrganizationsDataLoading
  }

  /**
   * Get all organizations data
   */
  @computed
  get allOrganizations(): OrganizationDomain.OrganizationsSummaryGetResponse | null {
    return this.$allOrganizations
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
   */
  @action
  async refetchOrganizations(): Promise<void> {
    this.$isOrganizationsDataLoading = true
    this.$isRefetching = true

    // Preserve current selections to restore them if they're still valid after refetch
    const currentSelections = this.$ids ? [...this.$ids] : null

    try {
      const allOrgs = await this.rootStore.environment.queryClient.fetchQuery({
        queryKey: ['getOrganizationList'],
        queryFn: async () => {
          return this.rootStore.environment.restService.getOrganizationList({})
        }
      })

      // Update organizations without cleaning first
      this.$allOrganizations = allOrgs || []
      this.$isOrganizationsDataLoading = false

      // If we had selections before, try to preserve them
      if (currentSelections && currentSelections.length > 0) {
        const validOrgIds = new Set(
          this.$allOrganizations
            .map(org => org.id)
            .filter((id): id is string => isDefined(id))
        )

        // Only keep selections that are still valid
        const preservedSelections = currentSelections.filter(id =>
          validOrgIds.has(id)
        )

        // If we still have valid selections, keep them
        if (preservedSelections.length > 0) {
          this.$ids = preservedSelections
        } else {
          // Only clear if none of the previous selections are valid
          this.$ids = null
        }

        // Save the preserved state
        this._saveToLocalStorage()
      }

      // Clear refetching flag after a short delay to ensure UI has time to update
      setTimeout(() => {
        this.$isRefetching = false
      }, 100)
    } catch (error) {
      console.error('Failed to refetch organization data:', error)
      this.$isOrganizationsDataLoading = false
      this.$isRefetching = false
      // Don't update organizations on error to keep existing data
    }
  }

  /**
   * Private Methods
   */

  /**
   * Initialize organization data by triggering a fetch
   */
  @action
  private async _initializeOrganizationData(): Promise<void> {
    try {
      const allOrgs = await this.rootStore.environment.queryClient.fetchQuery({
        queryKey: ['getOrganizationList'],
        queryFn: async () => {
          return this.rootStore.environment.restService.getOrganizationList({})
        }
      })
      this._updateOrganizations(allOrgs)
    } catch (error) {
      console.error('Failed to load organization data:', error)
      // Update $allOrganizations to an empty array by passing undefined - this will hide the KPI widgets
      this._updateOrganizations()
    }
  }

  /**
   * Update organizations and set loading state to false
   */
  @action
  private _updateOrganizations(
    organizationData?: OrganizationDomain.OrganizationsSummaryGetResponse
  ): void {
    this.$allOrganizations = organizationData || []
    this.$isOrganizationsDataLoading = false

    // Clean up any invalid organization IDs after organizations are loaded
    this._cleanInvalidOrganizationIds()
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
  } /**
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
        console.warn('Failed to parse stored state from localStorage:', e)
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
    const stores = this.rootStore.stores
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
