import type { ColDef } from 'ag-grid-community'
import { action, computed, makeObservable, observable } from 'mobx'
import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import type {
  ContractColDef,
  ContractColumnField,
  ContractFilterKey,
  SortableContractField
} from '@/src/components/routes/TruePayRoute/ContractsRoute/schemas'
import { sortableContractFields } from '@/src/components/routes/TruePayRoute/ContractsRoute/schemas'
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
 * Storage key for persisting filter visibility state in localStorage
 */
export const FILTER_VISIBILITY_STORAGE_KEY = 'contracts_filterVisibility'

/**
 * Query key factory for contracts-related queries
 */
export const contractsKeys = {
  all: ['contracts'] as const,
  list: () => [...contractsKeys.all, 'list'] as const,
  payers: () => [...contractsKeys.all, 'payers'] as const
}

/**
 * Interface for row data used in AG Grid
 * Uses camelCase for consistency with frontend code
 * The contract field is a ContractEntity that handles snake_case mapping
 */
export interface ContractsRowData {
  id: string
  contractName: string
  payer: string
  organizationIds: string[]
  effectiveDate: Date
  endDate: Date
  status: ContractDomain.ContractStatusEnum
  contract: ContractEntity
  /** Only used for column declarations */
  actions: string
}

/**
 * URL state schema for contracts route
 */
export interface ContractsUrlState {
  sort?: SortableContractField
  sortOrder?: 'asc' | 'desc'
  payer?: string[]
  status?: string[]
  contractName?: string[]
}

/**
 * Default filter visibility configuration
 * Controls which filters are visible by default
 */
export const DEFAULT_FILTER_VISIBILITY: Record<ContractFilterKey, boolean> = {
  payer: true,
  status: true,
  contractName: true
}

/**
 * Manages contracts table state, filters, and configuration with localStorage persistence
 * Uses client-side row model since all contracts are fetched at once
 */
export class ContractsStore extends BaseDataGridStore<
  ContractsRowData,
  ContractColumnField,
  SortableContractField,
  ContractFilterKey,
  ContractsUrlState
> {
  /**
   * Valid sortable columns
   */
  static readonly SORT_COLUMNS = sortableContractFields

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

  @observable private $contracts: ContractDomain.TruePayContract[] = []

  private $contractDetailsStoreManager: ContractDetailsStoreManager
  private $contractChargesStoreManager: ContractChargesStoreManager
  private $contractModifiersStoreManager: ContractModifiersStoreManager
  private $contractProvisionsStoreManager: ContractProvisionsStoreManager

  constructor(rootStore: RootStore) {
    const { t } = rootStore.i18nHelpers

    const config: BaseDataGridStoreConfig<ContractsRowData, ContractFilterKey> =
      {
        gridName: 'contracts',
        rowModelType: 'serverSide', // Use server-side row model for future filtering/sorting/paging support
        defaultFilterVisibility: DEFAULT_FILTER_VISIBILITY,
        urlFilterPersistence: {
          filterKeyToUrlKey: {
            payer: 'payer',
            status: 'status',
            contractName: 'contractName'
          },
          sortUrlKey: 'sort',
          sortOrderUrlKey: 'sortOrder'
        },
        filterConfigs: ContractsStore._createFilterConfigs(rootStore),
        searchPlaceholder: t(
          'routes.truePay.contracts.toolbar.search.placeholder'
        ),
        searchAriaLabel: t(
          'routes.truePay.contracts.toolbar.search.placeholder'
        ),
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
   */
  async loadContracts(): Promise<void> {
    this.gridLoader.setIsLoading(true)

    try {
      const response = await this.environment.queryClient.fetchQuery({
        queryKey: contractsKeys.list(),
        queryFn:
          async (): Promise<ContractDomain.ContractsGetPaginatedResponse> => {
            return await this.environment.contractsRestService.getContracts()
          },
        staleTime: 1000 * 60 * 5, // 5 minutes
        gcTime: 1000 * 60 * 30 // 30 minutes
      })

      this._setContracts(response.docs)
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
    await this.loadContracts()
  }

  /**
   * Public Methods
   */

  /**
   * Fetch rows for the grid (server-side row model)
   * Note: Backend doesn't support filtering/sorting/paging yet, so we fetch all data
   * In the future, this will send filter/sort/page parameters to the backend
   */
  async fetchRows(
    startRow: number,
    pageSize: number
  ): Promise<{ rows: ContractsRowData[]; totalRows: number }> {
    // Fetch all contracts from the backend
    const response = await this.environment.queryClient.fetchQuery({
      queryKey: contractsKeys.list(),
      queryFn:
        async (): Promise<ContractDomain.ContractsGetPaginatedResponse> => {
          // TODO: In the future, pass filter/sort/page parameters to getContracts()
          return await this.environment.contractsRestService.getContracts()
        },
      staleTime: 1000 * 60 * 5, // 5 minutes
      gcTime: 1000 * 60 * 30 // 30 minutes
    })

    // Store the contracts for refresh operations
    this._setContracts(response.docs)

    // Transform to row data
    const rows = response.docs.map(rawContract => {
      const contract = new ContractEntity(rawContract)
      return {
        id: contract.id,
        contractName: contract.contractName,
        payer: contract.payer,
        organizationIds: contract.organizationIds,
        effectiveDate: contract.effectiveDateAsDate,
        endDate: contract.endDateAsDate,
        status: contract.status,
        contract,
        actions: ''
      }
    })

    return {
      rows,
      totalRows: rows.length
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
  get contracts(): ContractDomain.TruePayContract[] {
    return this.$contracts
  }

  /**
   * Private Methods
   */

  /**
   * Processes column definitions to automatically set properties based on conventions:
   * - sortable: Set based on the sortable fields schema
   * - headerName: Auto-generated from field using translation key pattern
   *
   * @param columnDefs - Array of column definitions
   * @param t - Translation function
   * @returns Processed column definitions with auto-generated properties
   */
  static processColumnDefinitions(
    columnDefs: ContractColDef<ContractsRowData>[],
    t: UseTypedI18n['t']
  ): ColDef<ContractsRowData>[] {
    return columnDefs.map(colDef => {
      const processed = { ...colDef }

      // Auto-set sortable unless explicitly false
      if (colDef.sortable !== false) {
        const fieldId = colDef.field || colDef.colId
        const isSortable = fieldId
          ? ContractsStore.isSortableField(fieldId)
          : false
        processed.sortable = isSortable
      }

      // Auto-generate headerName from field if not already set
      if (!processed.headerName && processed.field) {
        const translationKey =
          `routes.truePay.contracts.columns.${processed.field}.headerName` as const
        processed.headerName = t(translationKey)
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
        }
        // Options will be derived from loaded data client-side by AG Grid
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
        staticOptions: [
          {
            label: t(`routes.truePay.contracts.status.active`),
            value: 'active'
          },
          { label: t(`routes.truePay.contracts.status.draft`), value: 'draft' },
          {
            label: t(`routes.truePay.contracts.status.expired`),
            value: 'expired'
          },
          {
            label: t(`routes.truePay.contracts.status.inactive`),
            value: 'inactive'
          }
        ]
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
        }
        // Options will be derived from loaded data client-side by AG Grid
      }
    ]
  }

  /**
   * Private action to set contracts
   */
  @action
  private _setContracts(contracts: ContractDomain.TruePayContract[]): void {
    this.$contracts = contracts
  }
}
