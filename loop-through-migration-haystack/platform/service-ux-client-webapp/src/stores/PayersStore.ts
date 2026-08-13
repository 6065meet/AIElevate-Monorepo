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
  type DataGridFilterConfig
} from './GridStore'

/**
 * Column field type for payers grid
 */
export type PayerColumnField = 'id' | 'name' | 'parentPayer'

/**
 * Sortable columns for payers grid
 */
export type SortablePayerField = 'id' | 'name'

/**
 * Filter keys for payers grid
 */
export type PayerFilterKey = never // No filters at this time

/**
 * URL state schema for payers route
 */
export interface PayersUrlState {
  sort?: SortablePayerField
  sortOrder?: 'asc' | 'desc'
}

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
  static readonly SORT_COLUMNS: readonly SortablePayerField[] = ['id', 'name']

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
  @observable private $isLoading = false
  @observable private $payers: ContractDomain.Payer[] = []

  /**
   * LoaderStore for tracking data loading state
   */
  public loader = new LoaderStore(this.rootStore)

  constructor(rootStore: RootStore) {
    const config: BaseDataGridStoreConfig<PayerEntity, PayerFilterKey> = {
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
      getRowId: params => params.data?.id ?? '',
      createColumnDefinitions: () => []
    }

    super(rootStore, config)

    // Initialize rowData for clientSide mode
    this.$rowData = []

    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Initialize the store and load payers data
   */
  async init(): Promise<void> {
    // Load payers data if not already loaded
    if (!this.$hasLoaded && !this.$isLoading && !this.loader.error) {
      await this._load(false)
    }

    // Wait for payers to be loaded if loading in progress
    if (!this.$hasLoaded) {
      await when(() => this.$hasLoaded)
    }

    // Set the row data from loaded payers
    this._updateGridData()

    await super.init()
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
   * Gets a payer by ID
   */
  getPayerById(payerId: string): PayerEntity | undefined {
    return this.payers.find(p => p.id === payerId)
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
   * Get payers list as PayerEntity instances
   * Automatically triggers loading if data hasn't been loaded yet
   */
  @computed
  get payers(): PayerEntity[] {
    // Trigger load if not already loaded or loading
    // Don't retry if there was an error (prevent infinite loops)
    if (!this.$hasLoaded && !this.$isLoading && !this.loader.error) {
      // Use void to explicitly ignore the promise - loading happens in background
      void this._load(false)
    }

    // Map raw payer data to PayerEntity instances
    return this.$payers.map(payer => new PayerEntity(payer))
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
   * Private action to set row data
   */
  @action
  private _setRowData(payers: PayerEntity[]): void {
    this.$rowData = payers
  }

  /**
   * Helper action to update grid data and optionally refresh
   */
  @action
  private _updateGridData(refresh = false): void {
    this._setRowData(this.payers)
    if (refresh) {
      this.refreshGrid()
    }
  }

  /**
   * Set loading state
   */
  @action
  private _setIsLoading(value: boolean): void {
    this.$isLoading = value
    this.loader.setIsLoading(value)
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
   * Set payers data
   */
  @action
  private _setPayers(payers: ContractDomain.Payer[]): void {
    this.$payers = payers
  }

  /**
   * Load payers from API
   */
  private async _load(forceReload = false): Promise<void> {
    // Don't reload if already loading
    if (this.$isLoading) {
      return
    }

    // Don't reload if data has already been loaded unless forceReload is true
    if (!forceReload && this.$hasLoaded) {
      return
    }

    this._setIsLoading(true)
    this._setDataLoadError(null)

    try {
      const response =
        await this.rootStore.environment.contractsRestService.getPayers()
      this._setPayers(response.data)
      this._setHasLoaded(true)
    } catch (error) {
      const errorObj = error instanceof Error ? error : new Error(String(error))
      this._setDataLoadError(errorObj)
      this.logger.error('Failed to load payers', { error: errorObj })
      // Don't throw - just set error state
    } finally {
      this._setIsLoading(false)
    }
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
    // Fetch payers from REST service
    const response =
      await rootStore.environment.contractsRestService.getPayers()

    // Filter by search term and map to filter options
    const payers = response.data || []
    const filtered = payers.filter(
      payer =>
        (!searchTerm ||
          payer.payer_name.toLowerCase().includes(searchTerm.toLowerCase())) &&
        !!payer.id
    )

    return filtered
      .map(payer => ({
        label: payer.payer_name,
        value: payer.id || payer.payer_name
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
