import { action, makeObservable, observable } from 'mobx'
import { ContractChargeFieldMapping } from '@/library-common-resources/validators/domains/Contract'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import { ContractChargeResponseEntity } from '@/src/entities/ContractChargeResponseEntity'
import { ContractChargesStore } from '@/src/stores/ContractChargesStore'
import { BaseDataGridStore } from '@/src/stores/GridStore'
import { LoaderStore } from '@/src/stores/LoaderStore'
import type { RootStore } from '@/src/stores/RootStore'

/**
 * Store for managing all standard charges across all contracts
 * Similar to ContractChargesStore but not tied to a specific contract
 * Includes payer and contract filters since charges span multiple contracts/payers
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
export class AllStandardChargesStore extends ContractChargesStore {
  /**
   * Map of contract ID -> LoaderStore for tracking loading/error states per contract
   * Observable to allow components to observe loading states
   */
  @observable private $contractLoaders: Map<string, LoaderStore> = new Map()
  /**
   * Constructs a new AllStandardChargesStore instance
   * Includes payer and contract filters since this view spans multiple contracts/payers
   */
  constructor(rootStore: RootStore) {
    // Create filter configs with payer and contract filters included
    const filterConfigs = ContractChargesStore._createFilterConfigs(
      rootStore,
      null,
      true, // Include payer filter for all charges view
      true // Include contract filter for all charges view
    )

    // Pass null as contractId and custom filterConfigs to parent
    super(rootStore, null, filterConfigs)

    makeObservable(this)
  }

  /**
   * Fetches all standard charges across all contracts
   * Sends filter and sort parameters to the backend using list params format
   */
  override async fetchRows(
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
      const contractData =
        await this.environment.contractsRestService.getContractById(contractId)

      // Add the contract to the shared ContractsStore so all pages can access it
      contractsStore.addContract(contractData)

      loader.setIsLoading(false)
      return contractData.contract_name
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
}
