import type { ColDef } from 'ag-grid-community'
import { action, computed, makeObservable, observable } from 'mobx'
import { extractTypedSearchFields } from '@/library-common-resources/validators/domains/Common/entities/listParams'
import {
  ContractDomain,
  ContractFieldMapping,
  ContractFieldsMetadata
} from '@/library-common-resources/validators/domains/Contract'
import { CONTRACTS_SORTABLE_COLUMNS } from '@/library-common-resources/validators/domains/UserPreferences/entities'
import type {
  ContractColDef,
  ContractColumnField,
  ContractFilterKey,
  SortableContractField
} from '@/src/components/routes/TruePayRoute/ContractsRoute/schemas'
import {
  type ContractAction,
  ContractEntity
} from '@/src/entities/ContractEntity'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import { ContractChargesStoreManager } from '@/src/stores/ContractChargesStoreManager'
import { ContractDetailsStoreManager } from '@/src/stores/ContractDetailsStoreManager'
import { ContractEditDrawerStore } from '@/src/stores/ContractEditDrawerStore'
import { ContractModifiersStoreManager } from '@/src/stores/ContractModifiersStoreManager'
import { ContractProvisionsStoreManager } from '@/src/stores/ContractProvisionsStoreManager'
import type { RootStore } from '@/src/stores/RootStore'
import {
  BaseDataGridStore,
  type BaseDataGridStoreConfig,
  type BaseUrlState,
  type DataGridFilterConfig,
  resolveFilterOptionsPageRequest,
  resolveFilterOptionsTotalCount
} from './GridStore'

/**
 * URL state schema for contracts route
 */
export interface ContractsUrlState extends BaseUrlState<SortableContractField> {
  payer?: string[]
  payerNames?: string[]
  status?: string[]
  contracts?: string[]
  organizationNames?: string[]
}

/**
 * Manages contracts table state, filters, and configuration with localStorage persistence
 * Uses client-side row model since all contracts are fetched at once
 */
export class ContractsStore extends BaseDataGridStore<
  ContractEntity,
  ContractColumnField,
  SortableContractField,
  ContractFilterKey,
  ContractsUrlState
> {
  /**
   * Valid sortable columns
   */
  static readonly SORT_COLUMNS = CONTRACTS_SORTABLE_COLUMNS

  /**
   * Checks if a given field is sortable
   */
  static isSortableField(
    field: string
  ): field is (typeof ContractsStore.SORT_COLUMNS)[number] {
    return ContractsStore.SORT_COLUMNS.includes(
      field as (typeof ContractsStore.SORT_COLUMNS)[number]
    )
  }

  @observable private $contractsById: Map<string, ContractDomain.Contract> =
    new Map()

  private $contractDetailsStoreManager: ContractDetailsStoreManager
  private $contractChargesStoreManager: ContractChargesStoreManager
  private $contractModifiersStoreManager: ContractModifiersStoreManager
  private $contractProvisionsStoreManager: ContractProvisionsStoreManager

  /** Edit Contract pane, reachable from both the list and details page */
  public readonly editDrawer: ContractEditDrawerStore

  constructor(rootStore: RootStore) {
    const { t } = rootStore.i18nHelpers

    const config: BaseDataGridStoreConfig<
      ContractEntity,
      ContractFilterKey,
      ContractsUrlState
    > = {
      gridName: 'contracts',
      rowModelType: 'serverSide', // Use server-side row model for future filtering/sorting/paging support
      filterPreferenceName: 'grid-filter-state-contracts',
      urlFilterPersistence: {
        filterKeyToUrlKey: {
          // Persist the payer-name filter to the explicit `payerNames` URL param
          // (mirrors `organizationNames` for the organization filter).
          payerName: 'payerNames',
          status: 'statuses',
          contractName: 'contracts',
          organizationNames: 'organizationNames'
        },
        sortUrlKey: 'sort',
        sortOrderUrlKey: 'sortOrder'
      },
      filterConfigs: ContractsStore._createFilterConfigs(rootStore),
      // Typed/scoped search: effective-date / last-updated columns are matched by
      // range when the term parses as a date; typing the displayed contract status
      // ("Active", "Expired", …) scopes the search to that status.
      typedSearch: {
        ...extractTypedSearchFields(ContractFieldsMetadata),
        statusFields: [
          {
            field: ContractFieldMapping.columnIdToField.status,
            options:
              ContractDomain.validators.ContractStatusEnumSchema.options.map(
                status => ({
                  value: status,
                  label: t(`routes.truePay.contracts.status.${status}`)
                })
              )
          }
        ]
      },
      searchAriaLabel: t('routes.truePay.contracts.toolbar.search.ariaLabel'),
      getRowId: params => params.data?.id ?? '',
      createColumnDefinitions: () => [],
      customEmptyMessage: {
        title: t('routes.truePay.contracts.emptyState.title')
      }
    }

    super(rootStore, config)

    this.$contractDetailsStoreManager = new ContractDetailsStoreManager(
      rootStore
    )
    this.$contractChargesStoreManager = new ContractChargesStoreManager(
      rootStore
    )
    this.$contractModifiersStoreManager = new ContractModifiersStoreManager(
      rootStore
    )
    this.$contractProvisionsStoreManager = new ContractProvisionsStoreManager(
      rootStore
    )
    this.editDrawer = new ContractEditDrawerStore(rootStore, this)

    makeObservable(this)
  }

  /**
   * Load contracts from the API
   * Used for manual refresh operations
   * Note: This method fetches all contracts without filters/sorts for backwards compatibility
   */
  async loadContracts(): Promise<void> {
    this.gridLoader.setIsLoading(true)

    try {
      const response =
        await this.environment.contractsRestService.getContracts()

      this._setContracts(response.data)
    } catch (error) {
      this.logger.error('Failed to load contracts', error)
      throw error
    } finally {
      setTimeout(() => {
        this.gridLoader.setIsLoading(false)
      }, 300) // Slight delay to prevent flicker
    }
  }

  /**
   * Refetch contracts
   */
  async refreshContracts(): Promise<void> {
    // Clear page cache and trigger grid refresh to show updated data
    this.refreshGrid()

    await this.loadContracts()
  }

  /**
   * Public Methods
   */

  /**
   * Fetch rows for the grid (server-side row model)
   * Sends filter and sort parameters to the backend using list params format
   */
  async fetchRows(
    startRow: number,
    pageSize: number
  ): Promise<{ rows: ContractEntity[]; totalRows: number }> {
    // Transform selectedFilters to replace contractName with id
    // The contractName filter returns contract IDs as values, but needs to filter by the id field
    const transformedFilters = { ...this.selectedFilters }
    if (transformedFilters.contractName) {
      const contractIds = transformedFilters.contractName
      delete transformedFilters.contractName
      if (contractIds && contractIds.length > 0) {
        transformedFilters.id = contractIds
      }
    }

    // Accumulate the raw contracts fetched across any auto-advanced pages so the
    // id cache stays hydrated for tooltip/detail lookups.
    const fetchedContracts: ContractDomain.Contract[] = []

    // Delegate to the shared ListParams helper. The contracts endpoint applies
    // post-fetch validation that can return fewer rows than requested for a
    // page; the helper auto-advances while `hasMore=true` to fill the requested
    // block and compacts trailing phantom rows, preventing the server-side row
    // model from being left with permanent "Loading..." placeholders.
    const result = await this.fetchListParamsRows({
      startRow,
      pageSize,
      fetchPage: async pageStartRow => {
        // Build query params using the generic method from BaseDataGridStore
        const queryParams = BaseDataGridStore.buildListParamsQuery({
          startRow: pageStartRow,
          pageSize,
          searchText: this.searchInput,
          searchExtraAlternatives: this.searchExtraAlternatives,
          selectedFilters: transformedFilters,
          sortModel: this.sortModel,
          fieldMapping: ContractFieldMapping
        })

        // Fetch contracts from the backend with query params
        const response =
          await this.environment.contractsRestService.getContracts(queryParams)

        fetchedContracts.push(...response.data)

        return {
          rows: response.data.map(
            rawContract => new ContractEntity(rawContract)
          ),
          paginationMetadata: response.metadata.pagination
        }
      }
    })

    // Store the contracts for refresh operations
    this._setContracts(fetchedContracts)

    return result
  }

  /**
   * Overrides the record count label to use contracts instead of records
   */
  protected formatRecordCountLabel(count: number, isFiltered: boolean): string {
    if (isFiltered) {
      // When filtered/searched, always use "results"
      return this.tPlural('components.dataGrid.recordCount.results', { count })
    }

    // When not filtered, use "total contracts"
    return this.tPlural('routes.truePay.recordCount.totalContracts', { count })
  }

  /**
   * Fetches distinct contract field values for name-based filter options.
   */
  private static async _fetchDistinctContractFieldOptions(
    rootStore: RootStore,
    field: string,
    searchTerm: string
  ): Promise<Array<{ label: string; value: string }>> {
    const queryParams = BaseDataGridStore.buildListParamsQuery({
      startRow: 0,
      pageSize: 100,
      selectedFilters: {},
      fieldMapping: ContractFieldMapping,
      distinctFields: [field],
      advancedFilters: searchTerm
        ? [
            {
              field,
              operator: 'contains',
              value: searchTerm
            }
          ]
        : undefined
    })

    const response =
      await rootStore.environment.contractsRestService.getContracts(queryParams)

    const values = Array.from(
      new Set(
        (response.distinctData ?? []).flatMap(item => {
          const value = item[field]

          if (typeof value === 'string') {
            return value.trim() ? [value] : []
          }

          if (Array.isArray(value)) {
            return value.filter(
              (entry): entry is string =>
                typeof entry === 'string' && entry.trim().length > 0
            )
          }

          return []
        })
      )
    ).sort((a, b) => a.localeCompare(b))

    return values.map(value => ({
      label: value,
      value
    }))
  }

  /**
   * Gets or creates a ContractDetailsStore for the specified contract ID
   */
  getDetailsStore(contractId: string) {
    return this.$contractDetailsStoreManager.getStore(contractId)
  }

  /**
   * Gets or creates a ContractChargesStore for the specified contract ID
   */
  getChargesStore(contractId: string) {
    return this.$contractChargesStoreManager.getStore(contractId)
  }

  /**
   * Gets or creates a ContractProvisionsStore for the specified contract ID
   */
  getProvisionsStore(contractId: string) {
    return this.$contractProvisionsStoreManager.getStore(contractId)
  }

  /**
   * Gets or creates a ContractModifiersStore for the specified contract ID
   */
  getModifiersStore(contractId: string) {
    return this.$contractModifiersStoreManager.getStore(contractId)
  }

  /**
   * Checks if a specific action is allowed on a contract
   * This method can access other stores for permission checks
   */
  allow(contract: ContractEntity, action: ContractAction): boolean {
    // Delegate to the entity's allow method
    // Future: Could add additional permission checks via this.rootStore.userStore
    return contract.allow(action)
  }

  /**
   * Computed Properties
   */

  /**
   * Gets the contracts as an array from the Map
   */
  @computed
  get contracts(): ContractDomain.Contract[] {
    return Array.from(this.$contractsById.values())
  }

  /**
   * Gets a contract by ID using O(1) Map lookup
   */
  getContractById(contractId: string): ContractDomain.Contract | undefined {
    return this.$contractsById.get(contractId)
  }

  /**
   * Fetches a contract by ID from the API and adds it to the cache
   * If the contract is already cached, returns immediately without fetching
   */
  async fetchContractById(
    contractId: string
  ): Promise<ContractDomain.Contract> {
    // Check if already cached
    const existingContract = this.getContractById(contractId)
    if (existingContract) {
      return existingContract
    }

    // Fetch from API
    const contractData =
      await this.environment.contractsRestService.getContractById(contractId)

    // Add to cache
    this.addContract(contractData)

    return contractData
  }

  /**
   * Fetches contracts with query params and adds them to the cache
   * Used for populating filter options or other bulk operations
   */
  async fetchContracts(
    queryParams: URLSearchParams
  ): Promise<ContractDomain.Contract[]> {
    // Fetch contracts from REST service
    const response =
      await this.environment.contractsRestService.getContracts(queryParams)

    // Add all fetched contracts to cache
    response.data.forEach(contract => {
      this.addContract(contract)
    })

    return response.data
  }

  /**
   * Fetches paginated contract filter options and hydrates the local cache.
   */
  async fetchContractFilterOptions(searchTerm: string, page?: number) {
    const { startRow, pageSize } = resolveFilterOptionsPageRequest(page)

    const queryParams = BaseDataGridStore.buildListParamsQuery({
      startRow,
      pageSize,
      searchText: searchTerm,
      selectedFilters: {},
      sortModel: { colId: 'contractName', sort: 'asc' },
      fieldMapping: ContractFieldMapping
    })

    const response =
      await this.environment.contractsRestService.getContracts(queryParams)

    response.data.forEach(contract => {
      this.addContract(contract)
    })

    return {
      items: response.data
        .map(contract => ({
          label: contract.contract_name,
          value: contract.id
        }))
        .sort((a, b) => a.label.localeCompare(b.label)),
      hasMore: response.metadata.pagination?.hasMore ?? false,
      totalCount: resolveFilterOptionsTotalCount(response.metadata.pagination)
    }
  }

  /**
   * Gets a formatted tooltip for a contract
   * Returns the contract name with translation formatting
   */
  getContractNameTooltip(contractId: string | null | undefined): string {
    const { t } = this.rootStore.i18nHelpers

    if (!contractId) {
      return t('routes.truePay.allStandardCharges.contractNameCell.noContract')
    }

    // Use O(1) Map lookup
    const contract = this.getContractById(contractId)
    const contractName = contract?.contract_name ?? contractId

    // Return formatted tooltip with translation
    return t('routes.truePay.allStandardCharges.tooltip.contractName', {
      contractName
    })
  }

  /**
   * Private Methods
   */

  /**
   * Processes column definitions to automatically set properties based on conventions:
   * - sortable: Set based on the sortable fields schema (from metadata)
   *   - Always uses metadata unless explicitly set to false
   * - headerName: Auto-generated from field using translation key pattern
   */
  static processColumnDefinitions(
    columnDefs: ContractColDef<ContractEntity>[],
    t: UseTypedI18n['t']
  ): ColDef<ContractEntity>[] {
    return columnDefs.map(colDef => {
      const processed = { ...colDef }

      // Auto-set sortable based on metadata, unless explicitly set to false
      // This ensures only columns marked as sortable in backend metadata can be sorted
      if (colDef.sortable !== false && colDef.sortable !== true) {
        const fieldId = colDef.field || colDef.colId
        const isSortable = fieldId
          ? ContractsStore.isSortableField(fieldId)
          : false
        processed.sortable = isSortable
      } else if (colDef.sortable === true) {
        // If explicitly set to true, verify it's actually sortable per metadata
        const fieldId = colDef.field || colDef.colId
        const isSortable = fieldId
          ? ContractsStore.isSortableField(fieldId)
          : false
        processed.sortable = isSortable
      }

      // Auto-generate headerName from field if not already set
      if (!processed.headerName) {
        if (processed.field) {
          const translationKey =
            `routes.truePay.contracts.columns.${processed.field}.headerName` as const
          processed.headerName = t(translationKey)
        } else {
          switch (processed.colId) {
            case 'actions': {
              const translationKey =
                `routes.truePay.contracts.columns.${processed.colId}.headerName` as const
              processed.headerName = t(translationKey)
              break
            }
          }
        }
      }

      return processed
    })
  }

  /**   * Creates filter configurations for the contracts grid
   */
  private static _createFilterConfigs(
    rootStore: RootStore
  ): DataGridFilterConfig<ContractFilterKey>[] {
    const { t, tPlural } = rootStore.i18nHelpers
    const basePath = 'routes.truePay.contracts.filters'

    return [
      {
        // Payer is filtered by distinct contract payer names (not IDs),
        // mirroring the All Standard Charges page. Persisted to the `payerNames`
        // URL param.
        filterKey: 'payerName',
        lang: {
          placeholder: t(`${basePath}.payer.placeholder`),
          selectedCountLabel: ({ count }) =>
            t(`${basePath}.payer.selectedCountLabel`, { count }),
          totalCountLabel: ({ count }) =>
            tPlural(`${basePath}.payer.totalCountLabel`, { count }),
          activeFilterLabel: ({ count, firstLabel }) =>
            tPlural(`${basePath}.payer.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        },
        fetchOptions: async (searchTerm: string) =>
          ContractsStore._fetchDistinctContractFieldOptions(
            rootStore,
            'payer_name',
            searchTerm
          )
      },
      {
        filterKey: 'status',
        lang: {
          placeholder: t(`${basePath}.status.placeholder`),
          selectedCountLabel: ({ count }) =>
            t(`${basePath}.status.selectedCountLabel`, { count }),
          totalCountLabel: ({ count }) =>
            tPlural(`${basePath}.status.totalCountLabel`, { count }),
          activeFilterLabel: ({ count, firstLabel }) =>
            tPlural(`${basePath}.status.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        },
        staticOptions:
          ContractDomain.validators.ContractStatusEnumSchema.options
            .map(status => ({
              label: t(`routes.truePay.contracts.status.${status}`),
              value: status
            }))
            .sort((a, b) => a.label.localeCompare(b.label))
      },
      {
        filterKey: 'contractName',
        lang: {
          placeholder: t(`${basePath}.contractName.placeholder`),
          selectedCountLabel: ({ count }) =>
            t(`${basePath}.contractName.selectedCountLabel`, { count }),
          totalCountLabel: ({ count }) =>
            tPlural(`${basePath}.contractName.totalCountLabel`, { count }),
          activeFilterLabel: ({ count, firstLabel }) =>
            tPlural(`${basePath}.contractName.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        },
        fetchOptions: async (searchTerm: string, page?: number) =>
          rootStore.stores.contractsStore.fetchContractFilterOptions(
            searchTerm,
            page
          )
      },
      {
        filterKey: 'organizationNames',
        lang: {
          placeholder: t(`${basePath}.organizationIds.placeholder`),
          selectedCountLabel: ({ count }) =>
            t(`${basePath}.organizationIds.selectedCountLabel`, { count }),
          totalCountLabel: ({ count }) =>
            tPlural(`${basePath}.organizationIds.totalCountLabel`, { count }),
          activeFilterLabel: ({ count, firstLabel }) =>
            tPlural(`${basePath}.organizationIds.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        },
        fetchOptions: async (searchTerm: string) =>
          ContractsStore._fetchDistinctContractFieldOptions(
            rootStore,
            'organization_names',
            searchTerm
          )
      }
    ]
  }

  /**
   * Private action to set contracts
   * Builds an indexed Map for O(1) lookups by ID
   */
  @action
  private _setContracts(contracts: ContractDomain.Contract[]): void {
    // Build indexed Map for fast lookups
    this.$contractsById = new Map(contracts.map(c => [c.id, c]))
  }

  /**
   * Public action to add or update a single contract in the cache
   * Allows other stores to populate the shared contract cache
   * Uses O(1) upsert operation
   */
  @action
  addContract(contract: ContractDomain.Contract): void {
    // Simple O(1) upsert - automatically handles both add and update
    this.$contractsById.set(contract.id, contract)
  }
}
