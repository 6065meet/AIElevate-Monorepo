import type {
  IServerSideDatasource,
  IServerSideGetRowsParams
} from 'ag-grid-community'
import { action, computed, makeObservable, observable } from 'mobx'
import type { ContractProvisionEntity } from '@/src/entities/ContractProvisionEntity'
import { ContractProvisionResponseEntity } from '@/src/entities/ContractProvisionResponseEntity'
import { BaseStore } from '@/src/stores/BaseStore'
import type { RootStore } from '@/src/stores/RootStore'

/**
 * Store for managing contract provisions table data and state
 * Each instance is tied to a specific contract ID
 */
export class ContractProvisionsStore extends BaseStore {
  @observable private $isLoading: boolean = false
  private readonly $contractId: string
  @observable private $error: Error | null = null
  @observable private $fetchError: Error | null = null
  @observable private $fetchCount: number = 0

  /**
   * Constructs a new ContractProvisionsStore instance for a specific contract
   */
  constructor(rootStore: RootStore, contractId: string) {
    super(rootStore, null)
    this.$contractId = contractId
    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Fetches rows for server-side row model using limit/offset pagination
   * Returns paginated data directly from the API
   */
  async fetchRows(
    startRow: number,
    pageSize: number
  ): Promise<{ rows: ContractProvisionEntity[]; totalRows: number }> {
    this._setIsLoading(true)
    this._setFetchError(null)
    const isFirstLoad = this.$fetchCount === 0
    this._setFetchCount(this.$fetchCount + 1)

    try {
      // Use limit/offset pagination for AG Grid server-side row model
      const response =
        await this.environment.contractsRestService.getContractProvisions({
          id: this.$contractId,
          paging: {
            type: 'limit-offset',
            limit: pageSize,
            offset: startRow
          }
        })

      // Wrap response in entity
      const responseEntity = new ContractProvisionResponseEntity(response)

      return {
        rows: responseEntity.provisions,
        totalRows: responseEntity.totalCount
      }
    } catch (error) {
      this.logger.error('Failed to fetch contract provisions', error)

      // First load errors are critical and should crash the page
      if (isFirstLoad) {
        this._setError(error as Error)
      } else {
        // Subsequent fetch errors are non-critical, show toast instead
        this._setFetchError(error as Error)
      }
      throw error
    } finally {
      setTimeout(
        () => {
          this._setIsLoading(false)
        },
        isFirstLoad ? 100 : 1
      ) // Slight delay to prevent flicker - longer on first load because that's when ag-grid has most issues with flicker
    }
  }

  /**
   * Computed Properties
   */

  /**
   * Gets the contract ID this store is managing
   */
  @computed
  get contractId(): string {
    return this.$contractId
  }

  /**
   * Gets the loading state
   */
  @computed
  get isLoading(): boolean {
    return this.$isLoading
  }

  /**
   * Gets whether the initial load has completed (at least one fetch has occurred)
   * Used to control animations that should only occur on initial load
   */
  @computed
  get isInitialLoadComplete(): boolean {
    return this.$fetchCount > 0
  }

  /**
   * Gets the critical error state (initial load failures)
   */
  @computed
  get error(): Error | null {
    return this.$error
  }

  /**
   * Gets the non-critical fetch error state (pagination failures)
   */
  @computed
  get fetchError(): Error | null {
    return this.$fetchError
  }

  /**
   * Actions
   */

  /**
   * Sets the loading state
   */
  @action
  private _setIsLoading(loading: boolean): void {
    this.$isLoading = loading
  }

  /**
   * Sets the fetch count
   */
  @action
  private _setFetchCount(count: number): void {
    this.$fetchCount = count
  }

  /**
   * Sets the critical error state
   */
  @action
  private _setError(error: Error | null): void {
    this.$error = error
  }

  /**
   * Sets the non-critical fetch error state
   */
  @action
  private _setFetchError(error: Error | null): void {
    this.$fetchError = error
  }

  /**
   * Clears the fetch error (e.g., after showing toast)
   */
  @action
  clearFetchError(): void {
    this.$fetchError = null
  }

  /**
   * Creates an AG Grid server-side datasource for infinite scroll
   */
  createDatasource(): IServerSideDatasource {
    return {
      getRows: async (params: IServerSideGetRowsParams) => {
        const { startRow, endRow } = params.request
        const pageSize = (endRow ?? 50) - (startRow ?? 0)

        try {
          // Fetch data from store
          const result = await this.fetchRows(startRow ?? 0, pageSize)

          // Provide rows to grid with proper row count
          params.success({
            rowData: result.rows,
            rowCount: result.totalRows
          })
        } catch (error) {
          console.error('Error fetching rows:', error)
          params.fail()
        }
      }
    }
  }

  /**
   * Private Methods
   * (No additional private methods needed)
   */
}
