import type { ColDef } from 'ag-grid-community'
import { action, computed, makeObservable, observable } from 'mobx'
import {
  ContractDomain,
  ContractFieldMapping
} from '@/library-common-resources/validators/domains/Contract'
import { CONTRACTS_SORTABLE_COLUMNS } from '@/library-common-resources/validators/domains/UserPreferences/entities'
import type {
  ContractColDef,
  ContractColumnField,
  ContractFilterKey,
  SortableContractField
} from '@/src/components/routes/TruePayRoute/ContractsRoute/schemas'
import { ContractEntity } from '@/src/entities/ContractEntity'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import { ContractChargesStoreManager } from '@/src/stores/ContractChargesStoreManager'
import { ContractDetailsStoreManager } from '@/src/stores/ContractDetailsStoreManager'
import { ContractModifiersStoreManager } from '@/src/stores/ContractModifiersStoreManager'
import { ContractProvisionsStoreManager } from '@/src/stores/ContractProvisionsStoreManager'
import type { RootStore } from '@/src/stores/RootStore'
import {
  BaseDataGridStore,
  type BaseDataGridStoreConfig,
  type DataGridFilterConfig
} from './GridStore'

/**
 * Query key factory for contracts-related queries
 */
export const contractsKeys = {
  all: ['contracts'] as const,
  list: () => [...contractsKeys.all, 'list'] as const,
  payers: () => [...contractsKeys.all, 'payers'] as const
}

/**
 * URL state schema for contracts route
 */
export interface ContractsUrlState {
  sort?: SortableContractField
  sortOrder?: 'asc' | 'desc'
  payer?: string[]
  status?: string[]
  contracts?: string[]
}

/**
 * Default filter visibility configuration
 * Controls which filters are visible by default
 */
export const DEFAULT_FILTER_VISIBILITY: Record<ContractFilterKey, boolean> = {
  contractName: true,
  hospitalName: false,
  hospitalAddress: false,
  hospitalLocation: false,
  licenseNumber: false,
  licenseState: false,
  cmsVersion: false,
  id: false,
  organizationIds: false,
  payer: true,
  status: true,
  effectiveDate: false,
  endDate: false,
  lastUpdatedOn: false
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
   * @param field - The field name to check
   * @returns True if the field is sortable
   */
  static isSortableField(
    field: string
  ): field is (typeof ContractsStore.SORT_COLUMNS)[number] {
    return ContractsStore.SORT_COLUMNS.includes(
      field as (typeof ContractsStore.SORT_COLUMNS)[number]
    )
  }

  @observable private $contracts: ContractDomain.Contract[] = []

  private $contractDetailsStoreManager: ContractDetailsStoreManager
  private $contractChargesStoreManager: ContractChargesStoreManager
  private $contractModifiersStoreManager: ContractModifiersStoreManager
  private $contractProvisionsStoreManager: ContractProvisionsStoreManager

  constructor(rootStore: RootStore) {
    const { t } = rootStore.i18nHelpers

    const config: BaseDataGridStoreConfig<ContractEntity, ContractFilterKey> = {
      gridName: 'contracts',
      rowModelType: 'serverSide', // Use server-side row model for future filtering/sorting/paging support
      filterPreferenceName: 'grid-filter-state-contracts',
      defaultFilterVisibility: DEFAULT_FILTER_VISIBILITY,
      urlFilterPersistence: {
        filterKeyToUrlKey: {
          payer: 'payer',
          status: 'status',
          contractName: 'contracts'
        },
        sortUrlKey: 'sort',
        sortOrderUrlKey: 'sortOrder'
      },
      filterConfigs: ContractsStore._createFilterConfigs(rootStore),
      searchPlaceholder: t(
        'routes.truePay.contracts.toolbar.search.placeholder'
      ),
      searchAriaLabel: t('routes.truePay.contracts.toolbar.search.placeholder'),
      getRowId: params => params.data?.id ?? '',
      createColumnDefinitions: () => []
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

    makeObservable(this)
  }

  /**
   * Load contracts from the API using TanStack Query
   * Used for manual refresh operations
   * Note: This method fetches all contracts without filters/sorts for backwards compatibility
   */
  async loadContracts(): Promise<void> {
    this.gridLoader.setIsLoading(true)

    try {
      const response = await this.environment.queryClient.fetchQuery({
        queryKey: contractsKeys.list(),
        queryFn: async (): Promise<ContractDomain.ContractsGetResponse> => {
          return await this.environment.contractsRestService.getContracts()
        },
        staleTime: 1000 * 60 * 5, // 5 minutes
        gcTime: 1000 * 60 * 30 // 30 minutes
      })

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
   * Invalidate and refetch contracts
   */
  async refreshContracts(): Promise<void> {
    await this.environment.queryClient.invalidateQueries({
      queryKey: contractsKeys.all
    })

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

    // Build query params using the generic method from BaseDataGridStore
    const queryParams = BaseDataGridStore.buildListParamsQuery({
      startRow,
      pageSize,
      searchText: this.searchInput,
      selectedFilters: transformedFilters,
      sortModel: this.sortModel,
      fieldMapping: ContractFieldMapping
    })

    // Fetch contracts from the backend with query params
    const response = await this.environment.queryClient.fetchQuery({
      queryKey: [...contractsKeys.list(), queryParams.toString()],
      queryFn: async (): Promise<ContractDomain.ContractsGetResponse> => {
        return await this.environment.contractsRestService.getContracts(
          queryParams
        )
      },
      staleTime: 1000 * 60 * 5, // 5 minutes
      gcTime: 1000 * 60 * 30 // 30 minutes
    })

    // Store the contracts for refresh operations
    this._setContracts(response.data)

    // Transform to row data
    const rows = response.data.map(rawContract => {
      return new ContractEntity(rawContract)
    })

    // Calculate total rows accounting for any filtering that occurred
    const totalRows = BaseDataGridStore.calculateTotalRows(
      response.metadata.pagination,
      rows.length
    )

    return {
      rows,
      totalRows
    }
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
   * Computed Properties
   */

  /**
   * Gets the raw contracts data
   */
  @computed
  get contracts(): ContractDomain.Contract[] {
    return this.$contracts
  }

  /**
   * Private Methods
   */

  /**
   * Processes column definitions to automatically set properties based on conventions:
   * - sortable: Set based on the sortable fields schema (from metadata)
   *   - Always uses metadata unless explicitly set to false
   * - headerName: Auto-generated from field using translation key pattern
   *
   * @param columnDefs - Array of column definitions
   * @param t - Translation function
   * @returns Processed column definitions with auto-generated properties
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
        filterKey: 'payer',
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
        fetchOptions: async (searchTerm: string) => {
          // Fetch payers from REST service
          const response =
            await rootStore.environment.contractsRestService.getPayers()

          // Filter by search term and map to filter options
          const payers = response.data || []
          const filtered = payers.filter(payer =>
            payer.payer_name.toLowerCase().includes(searchTerm.toLowerCase())
          )

          return filtered
            .map(payer => ({
              label: payer.payer_name,
              value: payer.payer_id
            }))
            .sort((a, b) => a.label.localeCompare(b.label))
        }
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
        fetchOptions: async (searchTerm: string) => {
          // Build query params using the helper method with contains filter
          const queryParams = BaseDataGridStore.buildListParamsQuery({
            startRow: 0,
            pageSize: 50,
            searchText: searchTerm, // This will use contains operator on searchable fields
            selectedFilters: {},
            sortModel: { colId: 'contractName', sort: 'asc' }, // Sort alphabetically by contract name
            fieldMapping: ContractFieldMapping
          })

          // Fetch contracts from REST service
          const response =
            await rootStore.environment.contractsRestService.getContracts(
              queryParams
            )

          // Map to filter options using id as value and contractName as label
          const contracts = response.data || []

          return contracts.map(contract => ({
            label: contract.contract_name,
            value: contract.id
          }))
        }
      }
    ]
  }

  /**
   * Private action to set contracts
   */
  @action
  private _setContracts(contracts: ContractDomain.Contract[]): void {
    this.$contracts = contracts
  }
}
