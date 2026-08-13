import { action, makeObservable, observable } from 'mobx'
import {
  ContractChargeFieldMapping,
  ContractDomain,
  ContractFieldMapping
} from '@/library-common-resources/validators/domains/Contract'
import { ALL_STANDARD_CHARGES_SORTABLE_COLUMNS } from '@/library-common-resources/validators/domains/UserPreferences'
import type {
  AllStandardChargeColDef,
  AllStandardChargeColumnField,
  AllStandardChargeFilterKey,
  AllStandardChargesUrlState,
  SortableAllStandardChargeColumn
} from '@/src/components/routes/TruePayRoute/AllStandardChargesRoute/schemas'
import { DEFAULT_FILTER_VISIBILITY } from '@/src/components/routes/TruePayRoute/AllStandardChargesRoute/schemas'
import { ROUTES } from '@/src/config/routeConstants'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import { ContractChargeResponseEntity } from '@/src/entities/ContractChargeResponseEntity'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import {
  isAllStandardChargeSortableField,
  processAllStandardChargeColumnDefinitions
} from '@/src/stores/ContractChargesStoreHelpers'
import { DrawerStore } from '@/src/stores/DrawerStore'
import type { RootStore } from '@/src/stores/RootStore'
import {
  BaseDataGridStore,
  type BaseDataGridStoreConfig,
  type DataGridFilterConfig
} from './GridStore'
import { LoaderStore } from './LoaderStore'

/**
 * Store for managing all standard charges across all contracts
 * Displays charges from all contracts with contract and payer filters
 * Uses separate URL schema from ContractChargesStore to support additional filters
 *
 * ## Contract Name Caching Strategy
 *
 * This store implements a two-tier caching approach for contract names:
 *
 * 1. **Shared ContractsStore Cache (Primary)**:
 *    - Contract data is stored in the shared `ContractsStore.$contractsById` Map
 *    - This cache persists across the app and is shared by all components
 *    - Provides O(1) lookup via `getContractName()` method
 *
 * 2. **Local LoaderStore Cache (Secondary)**:
 *    - Each contract has its own `LoaderStore` to track loading/error states
 *    - Stored in `$contractLoaders` Map for quick access
 *    - Cleared on component unmount via `clearContractNameCache()`
 *
 * ## Data Flow:
 *
 * 1. Component calls `ensureContractNameLoaded(contractId)`
 * 2. Store checks if contract exists in shared ContractsStore
 * 3. If cached: Returns immediately
 * 4. If not cached: Fetches from API and stores in ContractsStore
 * 5. LoaderStore tracks the async operation state (loading/error/success)
 *
 * ## Memory Management:
 *
 * - Contract data remains in ContractsStore (intentional for app-wide reuse)
 * - LoaderStore instances are cleared on component unmount
 * - This prevents memory leaks while maintaining data availability
 */
export class AllStandardChargesStore extends BaseDataGridStore<
  ContractChargeEntity,
  AllStandardChargeColumnField,
  SortableAllStandardChargeColumn,
  AllStandardChargeFilterKey,
  AllStandardChargesUrlState
> {
  /**
   * Map of contract ID -> LoaderStore for tracking loading/error states per contract
   * Observable to allow components to observe loading states
   */
  @observable private $contractLoaders: Map<string, LoaderStore> = new Map()

  public readonly drawerStore: DrawerStore<ContractChargeEntity>

  /**
   * Valid sortable columns for all standard charges
   */
  static readonly SORT_COLUMNS = ALL_STANDARD_CHARGES_SORTABLE_COLUMNS

  /**
   * Checks if a given field is sortable (static version)
   * @param field - The field name to check
   * @returns True if the field is sortable
   */
  static isSortableField(
    field: string
  ): field is (typeof AllStandardChargesStore.SORT_COLUMNS)[number] {
    return isAllStandardChargeSortableField(field)
  }

  /**
   * Processes column definitions to automatically set properties based on conventions:
   * - sortable: Set based on the sortable fields schema (from metadata)
   *   - Always uses metadata unless explicitly set to false
   * - headerName: Auto-generated from field using translation key pattern
   *   routes.truePay.standardCharges.columns.{field}
   *
   * @param columnDefs - Array of column definitions
   * @param t - Translation function
   * @returns Processed column definitions with auto-generated properties
   */
  static processColumnDefinitions(
    columnDefs: AllStandardChargeColDef[],
    t: UseTypedI18n['t']
  ): AllStandardChargeColDef[] {
    return processAllStandardChargeColumnDefinitions(columnDefs, t)
  }
  /**
   * Constructs a new AllStandardChargesStore instance
   * Includes payer and contract filters since this view spans multiple contracts/payers
   * Uses a separate preference key from ContractChargesStore due to different visible columns and URL schema
   */
  constructor(rootStore: RootStore) {
    const { t } = rootStore.i18nHelpers

    const config: BaseDataGridStoreConfig<
      ContractChargeEntity,
      AllStandardChargeFilterKey,
      AllStandardChargesUrlState
    > = {
      gridName: 'allStandardCharges',
      rowModelType: 'serverSide',
      filterPreferenceName: 'grid-filter-state-all-standard-charges',
      defaultFilterVisibility: DEFAULT_FILTER_VISIBILITY,
      urlFilterPersistence: {
        filterKeyToUrlKey: {
          codeType: 'codeType',
          plan: 'plan',
          code: 'codes',
          description: 'description',
          methodology: 'methodology',
          setting: 'setting',
          payerName: 'payers',
          contractId: 'contracts', // Maps to 'contracts' in URL
          modifiers: 'modifiers',
          contractedRate: 'contractedRate',
          estimatedAmount: 'estimatedAmount',
          grossCharge: 'grossCharge',
          discountedCash: 'discountedCash',
          minimumCharge: 'minimumCharge',
          maximumCharge: 'maximumCharge',
          standardChargePercentage: 'standardChargePercentage',
          standardChargeAlgorithm: 'standardChargeAlgorithm',
          drugUnitOfMeasurement: 'drugUnitOfMeasurement',
          drugTypeOfMeasurement: 'drugTypeOfMeasurement'
        },
        sortUrlKey: 'sort',
        sortOrderUrlKey: 'sortOrder'
      },
      createColumnDefinitions: () => {
        // Column definitions will be created dynamically with translations
        // This is a placeholder that returns empty array
        // Actual columns are created in the component with translations
        return []
      },
      filterConfigs: AllStandardChargesStore._createFilterConfigs(rootStore),
      searchPlaceholder: t(
        'routes.truePay.contractDetails.contractId.standardCharges.search.placeholder'
      ),
      searchAriaLabel: t(
        'routes.truePay.contractDetails.contractId.standardCharges.search.ariaLabel'
      ),
      getRowId: params => params.data.id
    }

    super(rootStore, config)

    // Initialize drawer store for all standard charges view
    this.drawerStore = new DrawerStore<ContractChargeEntity>(rootStore, {
      type: 'drawer',
      defaultWidth: 'xs',
      closeRoute: ROUTES.TRUE_PAY_STANDARD_CHARGES
    })

    makeObservable(this)
  }

  /**
   * Fetches all standard charges across all contracts
   * Sends filter and sort parameters to the backend using list params format
   */
  async fetchRows(
    startRow: number,
    pageSize: number
  ): Promise<{ rows: ContractChargeEntity[]; totalRows: number }> {
    // Build query params using the generic method from BaseDataGridStore
    const queryParams = BaseDataGridStore.buildListParamsQuery({
      startRow,
      pageSize,
      searchText: this.searchInput,
      selectedFilters: this.selectedFilters,
      sortModel: this.sortModel,
      fieldMapping: ContractChargeFieldMapping
    })

    // Fetch all charges from the backend with query params
    const response =
      await this.environment.contractsRestService.getAllCharges(queryParams)

    const responseEntity = new ContractChargeResponseEntity(response)

    // Calculate total rows accounting for any filtering that occurred
    const totalRows = BaseDataGridStore.calculateTotalRows(
      response.metadata.pagination,
      responseEntity.totalCount
    )

    return {
      rows: responseEntity.charges,
      totalRows
    }
  }

  /**
   * Gets a contract name from the ContractsStore cache
   *
   * **Public API:** Safe to call from components/renderers
   *
   * @param contractId - The contract ID to look up
   * @returns The contract name if cached, undefined otherwise
   *
   * @example
   * ```tsx
   * const contractName = allStandardChargesStore.getContractName(contractId)
   * ```
   */
  getContractName(contractId: string): string | undefined {
    const contract =
      this.rootStore.stores.contractsStore.getContractById(contractId)
    return contract?.contract_name
  }

  /**
   * Checks if a contract is cached in ContractsStore
   *
   * **Internal:** Primarily used internally, but safe to call from components
   *
   * @param contractId - The contract ID to check
   * @returns True if contract is in cache, false otherwise
   */
  hasContractName(contractId: string): boolean {
    return (
      this.rootStore.stores.contractsStore.getContractById(contractId) !==
      undefined
    )
  }

  /**
   * Gets or creates a LoaderStore for a specific contract ID
   *
   * **Public API:** Safe to call from components/renderers to observe loading states
   *
   * Used to track loading/error states for fetching contract names.
   * The LoaderStore is observable and will trigger re-renders when state changes.
   *
   * @param contractId - The contract ID to get loader for
   * @returns LoaderStore instance for the contract
   *
   * @example
   * ```tsx
   * const loader = allStandardChargesStore.getContractLoader(contractId)
   * if (loader.isLoading) {
   *   return <Loading />
   * }
   * ```
   */
  getContractLoader(contractId: string): LoaderStore {
    if (!this.$contractLoaders.has(contractId)) {
      this.$contractLoaders.set(contractId, new LoaderStore(this.rootStore))
    }
    const loader = this.$contractLoaders.get(contractId)
    if (!loader) {
      throw new Error(`Failed to get loader for contract ${contractId}`)
    }
    return loader
  }

  /**
   * Fetches and caches a contract by ID in the shared ContractsStore
   *
   * **Internal:** Automatically called by `ensureContractNameLoaded()`.
   * Components should rarely need to call this directly.
   *
   * If already cached, returns immediately without fetching.
   * Uses LoaderStore to track loading/error states.
   *
   * @param contractId - The contract ID to fetch
   * @returns The contract name (or contractId as fallback on error)
   */
  async fetchContractName(contractId: string): Promise<string> {
    const contractsStore = this.rootStore.stores.contractsStore

    // Check if already cached in ContractsStore
    const existingContract = contractsStore.getContractById(contractId)
    if (existingContract) {
      return existingContract.contract_name
    }

    const loader = this.getContractLoader(contractId)
    loader.setIsLoading(true)

    try {
      // Delegate fetching to ContractsStore
      const contract = await contractsStore.fetchContractById(contractId)

      loader.setIsLoading(false)
      return contract.contract_name
    } catch (error) {
      this.logger.error(`Failed to fetch contract for ID ${contractId}:`, error)
      loader.setError(error as Error)
      // Return the ID as fallback
      return contractId
    }
  }

  /**
   * Ensures a contract name is loaded in the cache
   *
   * **Public API:** Primary method for components to use
   *
   * If already cached, does nothing. Otherwise, triggers a fetch.
   * This is the recommended way for components to request contract data.
   * The method is fire-and-forget; use `getContractLoader()` to observe the async operation.
   *
   * @param contractId - The contract ID to ensure is loaded
   *
   * @example
   * ```tsx
   * useEffect(() => {
   *   if (contractId) {
   *     allStandardChargesStore.ensureContractNameLoaded(contractId)
   *   }
   * }, [contractId, allStandardChargesStore])
   * ```
   */
  ensureContractNameLoaded(contractId: string): void {
    // Check if already cached, if so, do nothing
    if (this.hasContractName(contractId)) {
      return
    }

    // If not in cache, fetch from API
    // Using void to explicitly ignore the promise (fire and forget)
    void this.fetchContractName(contractId)
  }

  /**
   * Clears the loader cache
   *
   * **Important:** Contract data remains in ContractsStore as it's shared across the app.
   * This method only clears the LoaderStore instances to prevent memory leaks.
   *
   * Should be called on component unmount to clean up resources.
   *
   * @example
   * ```tsx
   * useEffect(() => {
   *   return () => {
   *     allStandardChargesStore.clearContractNameCache()
   *   }
   * }, [allStandardChargesStore])
   * ```
   */
  @action
  clearContractNameCache(): void {
    this.$contractLoaders.clear()
  }

  /**
   * Computed Properties
   */

  /**
   * Gets the list of sortable columns
   */
  get sortableColumns(): readonly (typeof AllStandardChargesStore.SORT_COLUMNS)[number][] {
    return AllStandardChargesStore.SORT_COLUMNS
  }

  /**
   * Private Methods
   */

  /**
   * Overrides the record count label to use "charges" instead of "records"
   */
  protected formatRecordCountLabel(count: number, isFiltered: boolean): string {
    if (isFiltered) {
      // When filtered/searched, always use "results"
      return this.tPlural('components.dataGrid.recordCount.results', { count })
    }

    // When not filtered, use "total charges"
    return this.tPlural('routes.truePay.recordCount.totalCharges', { count })
  }

  /**
   * Static Methods
   */

  /**
   * Creates filter configurations for the all standard charges grid
   * Includes payer and contract filters for cross-contract/payer filtering
   * @param rootStore - Root store instance for accessing services and i18n
   */
  protected static _createFilterConfigs(
    rootStore: RootStore
  ): DataGridFilterConfig<AllStandardChargeFilterKey>[] {
    const { t, tPlural } = rootStore.i18nHelpers
    const basePath =
      'routes.truePay.contractDetails.contractId.standardCharges.filters'

    const filters: DataGridFilterConfig<AllStandardChargeFilterKey>[] = [
      {
        filterKey: 'methodology',
        lang: {
          placeholder: t(`${basePath}.methodology.placeholder`),
          selectedCountLabel: ({ count }) =>
            t(`${basePath}.methodology.selectedCountLabel`, { count }),
          totalCountLabel: ({ count }) =>
            tPlural(`${basePath}.methodology.totalCountLabel`, { count }),
          activeFilterLabel: ({ count, firstLabel }) =>
            tPlural(`${basePath}.methodology.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        },
        staticOptions:
          ContractDomain.validators.ContractMethodologyEnumSchema.options
            .map(methodology => ({
              label: methodology,
              value: methodology
            }))
            .sort((a, b) => a.label.localeCompare(b.label))
      },
      {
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
        fetchOptions: async (searchTerm: string) => {
          // Fetch all distinct payer names that actually exist in the charges data.
          // Using payer_name directly means values are human-readable names, not UUIDs,
          // so the backend filter, URL param, and display are all consistent.
          const queryParams = new URLSearchParams()
          queryParams.append('field', 'payer_name')
          queryParams.append('size', '100')

          const response =
            await rootStore.environment.contractsRestService.getContractChargesDistinctValues(
              {},
              queryParams
            )

          // Values are already payer names — use them directly as both label and value.
          // Client-side name filtering and alphabetical sort.
          return response.values
            .filter(
              name =>
                !searchTerm ||
                name.toLowerCase().includes(searchTerm.toLowerCase())
            )
            .map(name => ({ label: name, value: name }))
            .sort((a, b) => a.label.localeCompare(b.label))
        }
      },
      {
        filterKey: 'contractId',
        lang: {
          placeholder: t(`${basePath}.contract.placeholder`),
          selectedCountLabel: ({ count }) =>
            t(`${basePath}.contract.selectedCountLabel`, { count }),
          totalCountLabel: ({ count }) =>
            tPlural(`${basePath}.contract.totalCountLabel`, { count }),
          activeFilterLabel: ({ count, firstLabel }) =>
            tPlural(`${basePath}.contract.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        },
        fetchOptions: async (searchTerm: string) => {
          const contractsStore = rootStore.stores.contractsStore

          // Build query params for fetching contracts
          const queryParams = BaseDataGridStore.buildListParamsQuery({
            startRow: 0,
            pageSize: 50,
            searchText: searchTerm,
            selectedFilters: {},
            sortModel: { colId: 'contractName', sort: 'asc' },
            fieldMapping: ContractFieldMapping
          })

          // Delegate to ContractsStore to fetch and cache contracts
          const contracts = await contractsStore.fetchContracts(queryParams)

          // Map contracts to filter options (value and label)
          return contracts.map(contract => ({
            label: contract.contract_name,
            value: contract.id
          }))
        }
      },
      {
        filterKey: 'codeType',
        lang: {
          placeholder: t(`${basePath}.codeType.placeholder`),
          selectedCountLabel: ({ count }) =>
            t(`${basePath}.codeType.selectedCountLabel`, { count }),
          totalCountLabel: ({ count }) =>
            tPlural(`${basePath}.codeType.totalCountLabel`, { count }),
          activeFilterLabel: ({ count, firstLabel }) =>
            tPlural(`${basePath}.codeType.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        },
        staticOptions:
          ContractDomain.validators.ContractCodeTypeEnumSchema.options
            .map(codeType => ({
              label: codeType,
              value: codeType
            }))
            .sort((a, b) => a.label.localeCompare(b.label))
      },
      {
        filterKey: 'code',
        lang: {
          placeholder: t(`${basePath}.code.placeholder`),
          selectedCountLabel: ({ count }) =>
            t(`${basePath}.code.selectedCountLabel`, { count }),
          totalCountLabel: ({ count }) =>
            tPlural(`${basePath}.code.totalCountLabel`, { count }),
          activeFilterLabel: ({ count, firstLabel }) =>
            tPlural(`${basePath}.code.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        },
        fetchOptions: async (searchTerm: string) => {
          // Build query params for distinct values endpoint
          const queryParams = new URLSearchParams()
          queryParams.append('field', 'code')
          if (searchTerm) {
            queryParams.append('search', searchTerm)
          }
          queryParams.append('size', '100')

          // Fetch distinct codes from REST service
          const response =
            await rootStore.environment.contractsRestService.getContractChargesDistinctValues(
              {},
              queryParams
            )

          // Map to filter options
          return response.values.map(value => ({
            label: value,
            value
          }))
        }
      },
      {
        filterKey: 'description',
        lang: {
          placeholder: t(`${basePath}.description.placeholder`),
          selectedCountLabel: ({ count }) =>
            t(`${basePath}.description.selectedCountLabel`, { count }),
          totalCountLabel: ({ count }) =>
            tPlural(`${basePath}.description.totalCountLabel`, { count }),
          activeFilterLabel: ({ count, firstLabel }) =>
            tPlural(`${basePath}.description.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        },
        fetchOptions: async (searchTerm: string) => {
          // Build query params for distinct values endpoint
          const queryParams = new URLSearchParams()
          queryParams.append('field', 'description')
          if (searchTerm) {
            queryParams.append('search', searchTerm)
          }
          queryParams.append('size', '100')

          // Fetch distinct descriptions from REST service
          const response =
            await rootStore.environment.contractsRestService.getContractChargesDistinctValues(
              {},
              queryParams
            )

          // Map to filter options
          return response.values.map(value => ({
            label: value,
            value
          }))
        }
      },
      {
        filterKey: 'contractedRate',
        filterType: 'currencyRange',
        lang: {
          placeholder: t(`${basePath}.contractedRate.placeholder`),
          selectedCountLabel: ({ count }) =>
            t(`${basePath}.contractedRate.selectedCountLabel`, { count }),
          totalCountLabel: ({ count }) =>
            tPlural(`${basePath}.contractedRate.totalCountLabel`, { count }),
          activeFilterLabel: ({ count, firstLabel }) =>
            tPlural(`${basePath}.contractedRate.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        }
      },
      {
        filterKey: 'estimatedAmount',
        filterType: 'currencyRange',
        lang: {
          placeholder: t(`${basePath}.estimatedAmount.placeholder`),
          selectedCountLabel: ({ count }) =>
            t(`${basePath}.estimatedAmount.selectedCountLabel`, { count }),
          totalCountLabel: ({ count }) =>
            tPlural(`${basePath}.estimatedAmount.totalCountLabel`, { count }),
          activeFilterLabel: ({ count, firstLabel }) =>
            tPlural(`${basePath}.estimatedAmount.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        }
      },
      {
        filterKey: 'plan',
        lang: {
          placeholder: t(`${basePath}.plan.placeholder`),
          selectedCountLabel: ({ count }) =>
            t(`${basePath}.plan.selectedCountLabel`, { count }),
          totalCountLabel: ({ count }) =>
            tPlural(`${basePath}.plan.totalCountLabel`, { count }),
          activeFilterLabel: ({ count, firstLabel }) =>
            tPlural(`${basePath}.plan.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        },
        staticOptions:
          ContractDomain.validators.ContractPlanTypeEnumSchema.options
            .map(planType => ({
              label: planType,
              value: planType
            }))
            .sort((a, b) => a.label.localeCompare(b.label))
      },
      {
        filterKey: 'grossCharge',
        filterType: 'currencyRange',
        lang: {
          placeholder: t(`${basePath}.grossCharge.placeholder`),
          selectedCountLabel: ({ count }) =>
            t(`${basePath}.grossCharge.selectedCountLabel`, { count }),
          totalCountLabel: ({ count }) =>
            tPlural(`${basePath}.grossCharge.totalCountLabel`, { count }),
          activeFilterLabel: ({ count, firstLabel }) =>
            tPlural(`${basePath}.grossCharge.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        }
      },
      {
        filterKey: 'discountedCash',
        filterType: 'currencyRange',
        lang: {
          placeholder: t(`${basePath}.discountedCash.placeholder`),
          selectedCountLabel: ({ count }) =>
            t(`${basePath}.discountedCash.selectedCountLabel`, { count }),
          totalCountLabel: ({ count }) =>
            tPlural(`${basePath}.discountedCash.totalCountLabel`, { count }),
          activeFilterLabel: ({ count, firstLabel }) =>
            tPlural(`${basePath}.discountedCash.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        }
      },
      {
        filterKey: 'minimumCharge',
        filterType: 'currencyRange',
        lang: {
          placeholder: t(`${basePath}.minimumCharge.placeholder`),
          selectedCountLabel: ({ count }) =>
            t(`${basePath}.minimumCharge.selectedCountLabel`, { count }),
          totalCountLabel: ({ count }) =>
            tPlural(`${basePath}.minimumCharge.totalCountLabel`, { count }),
          activeFilterLabel: ({ count, firstLabel }) =>
            tPlural(`${basePath}.minimumCharge.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        }
      },
      {
        filterKey: 'maximumCharge',
        filterType: 'currencyRange',
        lang: {
          placeholder: t(`${basePath}.maximumCharge.placeholder`),
          selectedCountLabel: ({ count }) =>
            t(`${basePath}.maximumCharge.selectedCountLabel`, { count }),
          totalCountLabel: ({ count }) =>
            tPlural(`${basePath}.maximumCharge.totalCountLabel`, { count }),
          activeFilterLabel: ({ count, firstLabel }) =>
            tPlural(`${basePath}.maximumCharge.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        }
      },
      {
        filterKey: 'standardChargePercentage',
        filterType: 'percentageRange',
        lang: {
          placeholder: t(`${basePath}.standardChargePercentage.placeholder`),
          selectedCountLabel: ({ count }) =>
            t(`${basePath}.standardChargePercentage.selectedCountLabel`, {
              count
            }),
          totalCountLabel: ({ count }) =>
            tPlural(`${basePath}.standardChargePercentage.totalCountLabel`, {
              count
            }),
          activeFilterLabel: ({ count, firstLabel }) =>
            tPlural(`${basePath}.standardChargePercentage.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        }
      },
      {
        filterKey: 'standardChargeAlgorithm',
        lang: {
          placeholder: t(`${basePath}.standardChargeAlgorithm.placeholder`),
          selectedCountLabel: ({ count }) =>
            t(`${basePath}.standardChargeAlgorithm.selectedCountLabel`, {
              count
            }),
          totalCountLabel: ({ count }) =>
            tPlural(`${basePath}.standardChargeAlgorithm.totalCountLabel`, {
              count
            }),
          activeFilterLabel: ({ count, firstLabel }) =>
            tPlural(`${basePath}.standardChargeAlgorithm.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        },
        fetchOptions: async (searchTerm: string) => {
          // Build query params for distinct values endpoint
          const queryParams = new URLSearchParams()
          queryParams.append('field', 'standard_charge_algorithm')
          if (searchTerm) {
            queryParams.append('search', searchTerm)
          }
          queryParams.append('size', '100')

          // Fetch distinct algorithms from REST service
          const response =
            await rootStore.environment.contractsRestService.getContractChargesDistinctValues(
              {},
              queryParams
            )

          // Map to filter options
          return response.values.map(value => ({
            label: value,
            value
          }))
        }
      },
      {
        filterKey: 'setting',
        lang: {
          placeholder: t(`${basePath}.setting.placeholder`),
          selectedCountLabel: ({ count }) =>
            t(`${basePath}.setting.selectedCountLabel`, { count }),
          totalCountLabel: ({ count }) =>
            tPlural(`${basePath}.setting.totalCountLabel`, { count }),
          activeFilterLabel: ({ count, firstLabel }) =>
            tPlural(`${basePath}.setting.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        },
        staticOptions:
          ContractDomain.validators.ContractSettingEnumSchema.options
            .map(setting => ({
              label: setting,
              value: setting
            }))
            .sort((a, b) => a.label.localeCompare(b.label))
      },
      {
        filterKey: 'modifiers',
        lang: {
          placeholder: t(`${basePath}.modifiers.placeholder`),
          selectedCountLabel: ({ count }) =>
            t(`${basePath}.modifiers.selectedCountLabel`, { count }),
          totalCountLabel: ({ count }) =>
            tPlural(`${basePath}.modifiers.totalCountLabel`, { count }),
          activeFilterLabel: ({ count, firstLabel }) =>
            tPlural(`${basePath}.modifiers.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        },
        fetchOptions: async (searchTerm: string) => {
          // Build query params for distinct values endpoint
          const queryParams = new URLSearchParams()
          queryParams.append('field', 'modifiers')
          if (searchTerm) {
            queryParams.append('search', searchTerm)
          }
          queryParams.append('size', '100')

          // Fetch distinct modifiers from REST service
          const response =
            await rootStore.environment.contractsRestService.getContractChargesDistinctValues(
              {},
              queryParams
            )

          // Map to filter options
          return response.values.map(value => ({
            label: value,
            value
          }))
        }
      },
      {
        filterKey: 'drugUnitOfMeasurement',
        lang: {
          placeholder: t(`${basePath}.drugUnitOfMeasurement.placeholder`),
          selectedCountLabel: ({ count }) =>
            t(`${basePath}.drugUnitOfMeasurement.selectedCountLabel`, {
              count
            }),
          totalCountLabel: ({ count }) =>
            tPlural(`${basePath}.drugUnitOfMeasurement.totalCountLabel`, {
              count
            }),
          activeFilterLabel: ({ count, firstLabel }) =>
            tPlural(`${basePath}.drugUnitOfMeasurement.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        },
        fetchOptions: async (searchTerm: string) => {
          // Build query params for distinct values endpoint
          const queryParams = new URLSearchParams()
          queryParams.append('field', 'drug_unit_of_measurement')
          if (searchTerm) {
            queryParams.append('search', searchTerm)
          }
          queryParams.append('size', '100')

          // Fetch distinct drug units from REST service
          const response =
            await rootStore.environment.contractsRestService.getContractChargesDistinctValues(
              {},
              queryParams
            )

          // Map to filter options
          return response.values.map(value => ({
            label: value,
            value
          }))
        }
      },
      {
        filterKey: 'drugTypeOfMeasurement',
        lang: {
          placeholder: t(`${basePath}.drugTypeOfMeasurement.placeholder`),
          selectedCountLabel: ({ count }) =>
            t(`${basePath}.drugTypeOfMeasurement.selectedCountLabel`, {
              count
            }),
          totalCountLabel: ({ count }) =>
            tPlural(`${basePath}.drugTypeOfMeasurement.totalCountLabel`, {
              count
            }),
          activeFilterLabel: ({ count, firstLabel }) =>
            tPlural(`${basePath}.drugTypeOfMeasurement.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        },
        staticOptions:
          ContractDomain.validators.ContractDrugTypeOfMeasurementEnumSchema.unwrap()
            .def.options.map(option => option.value)
            .filter(
              (value): value is Exclude<typeof value, null> => value !== null
            )
            .map(drugType => ({
              label: drugType,
              value: drugType
            }))
            .sort((a, b) => a.label.localeCompare(b.label))
      }
    ]

    return filters
  }
}
