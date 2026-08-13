import type { ColDef } from 'ag-grid-community'
import { action, computed, makeObservable, observable, when } from 'mobx'
import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import { PayerEntity } from '@/src/entities/PayerEntity'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import { LoaderStore } from '@/src/stores/LoaderStore'
import type { RootStore } from '@/src/stores/RootStore'
import {
  BaseDataGridStore,
  type BaseDataGridStoreConfig,
  type BaseUrlState,
  type DataGridFilterConfig
} from './GridStore'

/**
 * Column field type for payers grid
 */
export type PayerColumnField = 'id' | 'name' | 'externalPayerId' | 'parentPayer'

/**
 * Sortable columns for payers grid
 */
export type SortablePayerField = 'id' | 'name' | 'externalPayerId'

/**
 * Filter keys for payers grid
 */
export type PayerFilterKey = never // No filters at this time

/**
 * URL state schema for payers route
 */
export interface PayersUrlState extends BaseUrlState<SortablePayerField> {}

/**
 * Default filter visibility configuration
 */
export const DEFAULT_FILTER_VISIBILITY: Record<PayerFilterKey, boolean> = {}

/**
 * Column definition type with proper typing for payers
 */
export type PayerColDef = ColDef<PayerEntity>

/**
 * Manages payers table state, filters, and configuration
 * Combines data loading and UI state management for payers
 * Uses client-side row model with data loaded from API
 */
export class PayersStore extends BaseDataGridStore<
  PayerEntity,
  PayerColumnField,
  SortablePayerField,
  PayerFilterKey,
  PayersUrlState
> {
  /**
   * Valid sortable columns
   */
  static readonly SORT_COLUMNS: readonly SortablePayerField[] = [
    'id',
    'name',
    'externalPayerId'
  ]

  /**
   * Checks if a given field is sortable
   */
  static isSortableField(
    field: string
  ): field is (typeof PayersStore.SORT_COLUMNS)[number] {
    return PayersStore.SORT_COLUMNS.includes(
      field as (typeof PayersStore.SORT_COLUMNS)[number]
    )
  }

  /**
   * Internal state for data loading
   */
  @observable private $hasLoaded = false
  @observable private $loadPromise: Promise<void> | null = null
  @observable private $payersMap = new Map<string, PayerEntity>()

  /**
   * LoaderStore for tracking data loading state
   */
  public loader = new LoaderStore(this.rootStore)

  constructor(rootStore: RootStore) {
    const config: BaseDataGridStoreConfig<
      PayerEntity,
      PayerFilterKey,
      PayersUrlState
    > = {
      gridName: 'payers',
      rowModelType: 'clientSide', // Use client-side since payers are already loaded
      defaultFilterVisibility: DEFAULT_FILTER_VISIBILITY,
      urlFilterPersistence: {
        filterKeyToUrlKey: {},
        sortUrlKey: 'sort',
        sortOrderUrlKey: 'sortOrder'
      },
      filterConfigs: PayersStore._createFilterConfigs(rootStore),
      searchPlaceholder: rootStore.i18nHelpers.t(
        'routes.truePay.payers.toolbar.search.placeholder'
      ),
      searchAriaLabel: rootStore.i18nHelpers.t(
        'routes.truePay.payers.toolbar.search.ariaLabel'
      ),
      showSearch: true,
      getRowId: params => params.data?.id ?? '',
      createColumnDefinitions: () => []
    }

    super(rootStore, config)

    // Initialize rowData for clientSide mode (also sets totalRowCount to 0)
    this.setRowData([])

    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Initialize the store and load payers data
   */
  async init(): Promise<void> {
    try {
      // Load payers data if not already loaded
      if (!this.$hasLoaded && !this.$loadPromise && !this.loader.error) {
        await this._load(false)
      }

      // Wait for payers to be loaded if loading in progress
      // Also break out if there's an error to prevent infinite waiting
      if (!this.$hasLoaded && !this.loader.error) {
        await when(() => this.$hasLoaded || this.loader.error !== null)
      }

      // If there was an error during load, set it on the store so DataGrid can display it
      if (this.loader.error) {
        // For client-side grids, we need to set the store's error (not just gridLoader.error)
        // so that shouldShowPersistentError returns true and hides filters
        this._setError(this.loader.error)
        this.gridLoader.setError(this.loader.error)
        // Clear filter loader so the skeleton doesn't show forever
        this.filterLoader.setIsLoading(false)
        // Don't call super.init() if there's an error - let DataGrid handle the error state
        return
      }

      // Set the row data from loaded payers
      this._updateGridData()

      await super.init()
    } finally {
      // Always stop the loading state, whether success or error
      this.gridLoader.setIsLoading(false)
    }
  }

  /**
   * Fetch rows for the grid
   * For client-side model, this returns all payers from the store's cache
   */
  async fetchRows(
    startRow: number,
    pageSize: number
  ): Promise<{ rows: PayerEntity[]; totalRows: number }> {
    // Get payers from the store's cached data
    const payers = this.payers

    return {
      rows: payers,
      totalRows: payers.length
    }
  }

  /**
   * Overrides the record count label to use "payers" instead of "records"
   */
  protected formatRecordCountLabel(count: number, isFiltered: boolean): string {
    if (isFiltered) {
      // When filtered/searched, always use "results"
      return this.tPlural('components.dataGrid.recordCount.results', { count })
    }

    // When not filtered, use "total payers"
    return this.tPlural('routes.truePay.recordCount.totalPayers', { count })
  }

  /**
   * Gets a payer by name with O(n) scan of the payers map.
   * Use when only a payer name is available (e.g. name-based filter values).
   * Triggers loading if payers haven't been loaded yet.
   */
  getPayerByName(name: string): PayerEntity | undefined {
    if (!this.$hasLoaded && !this.$loadPromise && !this.loader.error) {
      void this._load(false)
    }

    for (const payer of this.$payersMap.values()) {
      if (payer.name === name) return payer
    }
    return undefined
  }

  /**
   * Gets a payer by ID with O(1) lookup
   * Triggers loading if payers haven't been loaded yet
   */
  getPayerById(payerId: string): PayerEntity | undefined {
    // Trigger load if not already loaded or loading
    // This ensures data is available for lookups
    if (!this.$hasLoaded && !this.$loadPromise && !this.loader.error) {
      void this._load(false)
    }

    return this.$payersMap.get(payerId)
  }

  /**
   * Computed Properties
   */

  /**
   * Gets the list of sortable columns
   */
  @computed
  get sortableColumns(): readonly (typeof PayersStore.SORT_COLUMNS)[number][] {
    return PayersStore.SORT_COLUMNS
  }

  /**
   * Get payers list as PayerEntity instances from the observable Map
   * Automatically triggers loading if data hasn't been loaded yet
   */
  @computed
  get payers(): PayerEntity[] {
    // Trigger load if not already loaded or loading
    // Don't retry if there was an error (prevent infinite loops)
    if (!this.$hasLoaded && !this.$loadPromise && !this.loader.error) {
      // Use void to explicitly ignore the promise - loading happens in background
      void this._load(false)
    }

    // Return PayerEntity instances from the Map
    return Array.from(this.$payersMap.values())
  }

  /**
   * Check if payers have been loaded
   */
  @computed
  get hasLoaded(): boolean {
    return this.$hasLoaded
  }

  /**
   * Get a distinct list of parent payers from all loaded payers
   */
  @computed
  get distinctParentPayers() {
    return PayerEntity.getDistinctParentPayers(this.payers)
  }

  /**
   * Actions
   */

  /**
   * Refreshes the payers data
   */
  async refreshPayers(): Promise<void> {
    // Reload the data
    await this._load(true)

    // Wait for the data to be reloaded
    await when(() => this.$hasLoaded)

    // Update the row data with the refreshed payers
    this._updateGridData(true)
  }

  /**
   * Private Methods
   */

  /**
   * Helper action to update grid data and optionally refresh
   */
  @action
  private _updateGridData(refresh = false): void {
    this.setRowData(this.payers)
    if (refresh) {
      this.refreshGrid()
    }
  }

  /**
   * Set loading state
   */
  @action
  private _setLoadPromise(value: Promise<void> | null): void {
    this.$loadPromise = value
    this.loader.setIsLoading(value !== null)
  }

  /**
   * Set loaded state
   */
  @action
  private _setHasLoaded(value: boolean): void {
    this.$hasLoaded = value
  }

  /**
   * Set error state for data loading
   */
  @action
  private _setDataLoadError(error: Error | null): void {
    this.loader.setError(error)
  }

  /**
   * Set payers data - upserts PayerEntity instances into the observable Map
   */
  @action
  private _setPayers(payers: ContractDomain.Payer[]): void {
    // Clear the existing map
    this.$payersMap.clear()

    // Upsert each payer as a PayerEntity instance
    payers.forEach(payer => {
      const payerEntity = new PayerEntity(payer)
      if (payerEntity.id) {
        this.$payersMap.set(payerEntity.id, payerEntity)
      }
    })
  }

  /**
   * Load payers from API
   */
  private async _load(forceReload = false): Promise<void> {
    // Return existing promise if already loading
    if (this.$loadPromise) {
      return this.$loadPromise
    }

    // Don't reload if data has already been loaded unless forceReload is true
    if (!forceReload && this.$hasLoaded) {
      return
    }

    this._setDataLoadError(null)

    // Store the promise so concurrent calls can await it
    const promise = (async () => {
      try {
        const response =
          await this.rootStore.environment.contractsRestService.getPayers()
        this._setPayers(response.data)
        this._setHasLoaded(true)
      } catch (error) {
        const errorObj =
          error instanceof Error ? error : new Error(String(error))
        this._setDataLoadError(errorObj)
        this.logger.error('Failed to load payers', { error: errorObj })
        // Don't throw - just set error state
      } finally {
        // Clear the load promise when done
        this._setLoadPromise(null)
      }
    })()
    this._setLoadPromise(promise)

    return promise
  }

  /**
   * Static Methods
   */

  /**
   * Processes column definitions to automatically set properties based on conventions:
   * - sortable: Set based on SORT_COLUMNS (from metadata)
   *   - Always uses metadata unless explicitly set to false
   * - headerName: Auto-generated from field using translation key pattern
   *   routes.truePay.payers.columns.{field}.headerName
   */
  static processColumnDefinitions(
    columnDefs: PayerColDef[],
    t: UseTypedI18n['t']
  ): PayerColDef[] {
    return columnDefs.map(colDef => {
      const processed = { ...colDef }

      // Auto-set sortable based on metadata, unless explicitly set to false
      // This ensures only columns marked as sortable in SORT_COLUMNS can be sorted
      if (colDef.sortable !== false && colDef.sortable !== true) {
        const fieldId = colDef.field || colDef.colId
        const isSortable = fieldId
          ? PayersStore.isSortableField(fieldId)
          : false
        processed.sortable = isSortable
      } else if (colDef.sortable === true) {
        // If explicitly set to true, verify it's actually sortable per metadata
        const fieldId = colDef.field || colDef.colId
        const isSortable = fieldId
          ? PayersStore.isSortableField(fieldId)
          : false
        processed.sortable = isSortable
      }

      // Auto-generate headerName from field if not already set
      if (!processed.headerName && processed.field) {
        const field = processed.field as PayerColumnField
        const translationKey =
          `routes.truePay.payers.columns.${field}.headerName` as const
        processed.headerName = t(translationKey)
      }

      return processed
    })
  }

  /**
   * Fetches payer filter options with search filtering
   * Shared method used by multiple stores for consistent payer filtering
   */
  static async fetchPayerFilterOptions(
    rootStore: RootStore,
    searchTerm: string
  ): Promise<Array<{ label: string; value: string }>> {
    const payersStore = rootStore.stores.payersStore
    // Ensure payers are loaded -- this will not reload if already loaded or loading
    await payersStore.init()
    // Filter by search term and map to filter options
    const payers = payersStore.payers
    const filtered = payers.filter(
      payer =>
        (!searchTerm ||
          payer.name.toLowerCase().includes(searchTerm.toLowerCase())) &&
        !!payer.id
    )

    return filtered
      .map(payer => ({
        label: payer.name,
        value: payer.id || payer.name
      }))
      .sort((a, b) => a.label.localeCompare(b.label))
  }

  /**
   * Creates filter configurations for the payers grid
   */
  protected static _createFilterConfigs(
    rootStore: RootStore
  ): DataGridFilterConfig<PayerFilterKey>[] {
    // No filters configured at this time
    return []
  }
}
