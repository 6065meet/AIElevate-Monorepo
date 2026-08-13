import type { ColDef } from 'ag-grid-community'
import { action, computed, makeObservable, observable } from 'mobx'
import {
  type ContractDomain,
  PayerFieldMapping
} from '@/library-common-resources/validators/domains/Contract'
import { PAYERS_SORTABLE_COLUMNS } from '@/library-common-resources/validators/domains/UserPreferences/entities'
import { PayerEntity } from '@/src/entities/PayerEntity'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import type { RootStore } from '@/src/stores/RootStore'
import {
  BaseDataGridStore,
  type BaseDataGridStoreConfig,
  type BaseUrlState,
  type DataGridFilterConfig,
  DEFAULT_FILTER_OPTIONS_PAGE_SIZE,
  resolveFilterOptionsPageRequest,
  resolveFilterOptionsTotalCount
} from './GridStore'

/**
 * Column fields for the payers grid — single source of truth for PayerColumnField
 */
const PAYER_COLUMN_FIELDS = [
  'id',
  'name',
  'externalPayerId',
  'parentPayer'
] as const

/**
 * Column field type for payers grid
 */
export type PayerColumnField = (typeof PAYER_COLUMN_FIELDS)[number]

/**
 * Sortable columns for payers grid — derived from backend metadata
 */
export type SortablePayerField = (typeof PAYERS_SORTABLE_COLUMNS)[number]

/**
 * Filter keys for payers grid
 */
export type PayerFilterKey = never // No filters at this time

/**
 * URL state schema for payers route
 */
export interface PayersUrlState extends BaseUrlState<SortablePayerField> {}

/**
 * Column definition type with proper typing for payers
 */
export type PayerColDef = ColDef<PayerEntity>

/**
 * Manages payers table state, filters, and column state persistence
 * Uses server-side row model with infinite scroll — only loads one page at a time
 */
export class PayersStore extends BaseDataGridStore<
  PayerEntity,
  PayerColumnField,
  SortablePayerField,
  PayerFilterKey,
  PayersUrlState
> {
  /**
   * Valid sortable columns — derived from backend metadata via PAYERS_SORTABLE_COLUMNS
   */
  static readonly SORT_COLUMNS: typeof PAYERS_SORTABLE_COLUMNS =
    PAYERS_SORTABLE_COLUMNS

  /**
   * Checks if a given field is sortable
   */
  static isSortableField(
    field: string
  ): field is (typeof PayersStore.SORT_COLUMNS)[number] {
    // Widen to readonly string[] so includes() accepts any string candidate
    const sortColumns: readonly string[] = PayersStore.SORT_COLUMNS

    return sortColumns.includes(field)
  }

  /**
   * Local payer cache: populated incrementally as grid pages are loaded.
   * Also used by `getPayerByName`, `getPayerById`, and the `payers` computed.
   */
  @observable private $payersMap = new Map<string, PayerEntity>()

  /**
   * Tracks in-flight per-ID API requests to avoid duplicate fetches.
   * Not observable — only used for deduplication bookkeeping.
   */
  private _pendingPayerFetches = new Map<
    string,
    Promise<PayerEntity | undefined>
  >()

  /**
   * Caches IDs that returned no result from the API to prevent repeated
   * network calls for unknown/invalid payer IDs in reactive components.
   * Not observable — only used for deduplication bookkeeping.
   */
  private _notFoundPayerIds = new Set<string>()

  constructor(rootStore: RootStore) {
    const config: BaseDataGridStoreConfig<
      PayerEntity,
      PayerFilterKey,
      PayersUrlState
    > = {
      gridName: 'payers',
      rowModelType: 'serverSide',
      filterPreferenceName: 'grid-filter-state-payers',
      urlFilterPersistence: {
        filterKeyToUrlKey: {},
        sortUrlKey: 'sort',
        sortOrderUrlKey: 'sortOrder'
      },
      filterConfigs: PayersStore._createFilterConfigs(rootStore),
      searchAriaLabel: rootStore.i18nHelpers.t(
        'routes.truePay.payers.toolbar.search.ariaLabel'
      ),
      showSearch: true,
      getRowId: params => params.data?.id ?? '',
      createColumnDefinitions: () => [],
      customEmptyMessage: {
        title: rootStore.i18nHelpers.t('routes.truePay.payers.emptyState.title')
      }
    }

    super(rootStore, config)

    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Initialize the store — server-side grid handles data loading via fetchRows
   */
  async init(): Promise<void> {
    await super.init()
  }

  /**
   * Fetch a single page of payers for the server-side infinite scroll grid.
   * Also populates the local payer cache so lookups (e.g. getPayerById) benefit
   * from rows that have already been rendered.
   */
  async fetchRows(
    startRow: number,
    pageSize: number
  ): Promise<{ rows: PayerEntity[]; totalRows: number }> {
    const queryParams = BaseDataGridStore.buildListParamsQuery({
      startRow,
      pageSize,
      searchText: this.searchInput,
      selectedFilters: this.selectedFilters,
      sortModel: this.sortModel,
      fieldMapping: PayerFieldMapping
    })

    const response =
      await this.rootStore.environment.contractsRestService.getPayers(
        queryParams
      )

    // Populate local cache from each page so lookups work without extra requests
    this._addPayersToMap(response.data)

    // Reuse the cached PayerEntity instances rather than creating duplicate objects
    const rows = response.data
      .filter(payer => !!payer.id)
      .map(payer => this.$payersMap.get(payer.id))
      .filter((payer): payer is PayerEntity => payer !== undefined)

    const totalRows = BaseDataGridStore.calculateTotalRows(
      response.metadata.pagination,
      rows.length
    )

    return { rows, totalRows }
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
   * Gets a payer by name with O(n) scan of the payers cache.
   * Only returns payers that have already been loaded through the grid.
   * Use when only a payer name is available and the payer is expected to be cached.
   */
  getPayerByName(name: string): PayerEntity | undefined {
    for (const payer of this.$payersMap.values()) {
      if (payer.name === name) return payer
    }
    return undefined
  }

  /**
   * Returns a payer by ID from the local cache synchronously.
   * If the payer is not yet cached, triggers a background fetch via the API so that
   * MobX-observable components will re-render once the data arrives.
   *
   * For contexts that need to await the result (e.g. non-reactive code), use fetchPayerById.
   */
  getPayerById(payerId: string): PayerEntity | undefined {
    const cached = this.$payersMap.get(payerId)
    if (
      !cached &&
      !this._pendingPayerFetches.has(payerId) &&
      !this._notFoundPayerIds.has(payerId)
    ) {
      void this.fetchPayerById(payerId).catch(error => {
        this.logger.error('Background fetch payer by id failed', {
          payerId,
          error
        })
      })
    }
    return cached
  }

  /**
   * Fetches a single payer by ID from the API using an id filter.
   * Populates the local cache so subsequent synchronous getPayerById calls succeed.
   * Returns undefined if the payer is not found.
   */
  async fetchPayerById(payerId: string): Promise<PayerEntity | undefined> {
    // Return from cache if already present
    const cached = this.$payersMap.get(payerId)
    if (cached) return cached

    // Avoid duplicate in-flight requests for the same ID
    const existing = this._pendingPayerFetches.get(payerId)
    if (existing) return existing

    const promise = (async () => {
      try {
        const payer =
          await this.rootStore.environment.contractsRestService.getPayerById(
            payerId
          )
        if (payer) {
          this._addPayersToMap([payer])
          return this.$payersMap.get(payerId)
        }

        // Cache the negative result to prevent repeated fetches for missing IDs
        this._notFoundPayerIds.add(payerId)
      } catch (error) {
        this.logger.error('Failed to fetch payer by id', { payerId, error })
        // Rethrow so callers can distinguish transient failures from "not found"
        throw error
      } finally {
        this._pendingPayerFetches.delete(payerId)
      }
    })()

    this._pendingPayerFetches.set(payerId, promise)
    return promise
  }

  /**
   * Computed Properties
   */

  /**
   * Gets the list of sortable columns
   */
  @computed
  get sortableColumns(): typeof PAYERS_SORTABLE_COLUMNS {
    return PayersStore.SORT_COLUMNS
  }

  /**
   * Returns payer entities from the local cache.
   * The cache is populated incrementally as the grid scrolls through pages.
   */
  @computed
  get payers(): PayerEntity[] {
    return Array.from(this.$payersMap.values())
  }

  /**
   * Get a distinct list of parent payers from all cached payers
   */
  @computed
  get distinctParentPayers() {
    return PayerEntity.getDistinctParentPayers(this.payers)
  }

  /**
   * Actions
   */

  /**
   * Refreshes the payers grid by clearing the page cache and triggering a re-fetch.
   * Also resets the local payer cache so stale entries and negative-lookup IDs are
   * evicted — getPayerById will re-fetch as needed.
   */
  refreshPayers(): void {
    this._resetPayerCache()
    this.refreshGrid()
  }

  /**
   * Searches for payers whose name matches `searchTerm` server-side and returns
   * one page of plain `{id, name}` results sorted by name for the picker.
   *
   * Intentionally does NOT write results to `$payersMap`. This method is designed for use
   * with BasicPicker's dynamic-options callback, which maintains its own result cache.
   * Keeping the two caches separate avoids stale data leaking between the picker and the grid,
   * and prevents the payers map from growing unboundedly from transient search queries.
   */
  async searchPayers(
    searchTerm: string
  ): Promise<Array<{ id: string; name: string }>> {
    const queryParams = BaseDataGridStore.buildListParamsQuery({
      startRow: 0,
      pageSize: DEFAULT_FILTER_OPTIONS_PAGE_SIZE,
      searchText: searchTerm,
      selectedFilters: {},
      sortModel: { colId: 'name', sort: 'asc' },
      fieldMapping: PayerFieldMapping
    })
    const response =
      await this.rootStore.environment.contractsRestService.getPayers(
        queryParams
      )
    return response.data
      .filter(payer => !!payer.id)
      .map(payer => ({
        id: payer.id,
        name: payer.payer_name
      }))
  }

  /**
   * Private Methods
   */

  /**
   * Marks all payers as fully loaded (used by fetchAllPayers)
   */
  @action
  private _resetPayerCache(): void {
    this.$payersMap.clear()
    this._notFoundPayerIds.clear()
  }

  /**
   * Upserts an array of raw payer objects into the observable map as PayerEntity instances
   */
  @action
  private _addPayersToMap(payers: ContractDomain.Payer[]): void {
    payers.forEach(payer => {
      const entity = new PayerEntity(payer)
      if (entity.id) {
        this.$payersMap.set(entity.id, entity)
      }
    })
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

      // Auto-generate headerName from field if not already set.
      // find() narrows the loosely-typed ColDef field to the known column union.
      const field = PAYER_COLUMN_FIELDS.find(
        knownField => knownField === processed.field
      )

      if (!processed.headerName && field) {
        processed.headerName = t(
          `routes.truePay.payers.columns.${field}.headerName`
        )
      }

      return processed
    })
  }

  /**
   * Fetches payer filter options with search filtering.
   * Calls the API directly — no bulk load required.
   * Shared method used by multiple stores for consistent payer filtering.
   */
  static async fetchPayerFilterOptions(
    rootStore: RootStore,
    searchTerm: string,
    page?: number
  ) {
    const { startRow, pageSize } = resolveFilterOptionsPageRequest(page)

    const queryParams = BaseDataGridStore.buildListParamsQuery({
      startRow,
      pageSize,
      searchText: searchTerm,
      selectedFilters: {},
      sortModel: { colId: 'name', sort: 'asc' },
      fieldMapping: PayerFieldMapping
    })

    const response =
      await rootStore.environment.contractsRestService.getPayers(queryParams)

    return {
      items: response.data
        .filter(payer => !!payer.id)
        .map(payer => ({
          label: payer.payer_name,
          value: payer.id
        }))
        .sort((a, b) => a.label.localeCompare(b.label)),
      hasMore: response.metadata.pagination?.hasMore ?? false,
      totalCount: resolveFilterOptionsTotalCount(response.metadata.pagination)
    }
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
