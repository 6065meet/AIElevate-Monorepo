import { ContractChargeFieldMapping } from '@/library-common-resources/validators/domains/Contract'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import { ContractChargeResponseEntity } from '@/src/entities/ContractChargeResponseEntity'
import { ContractChargesStore } from '@/src/stores/ContractChargesStore'
import { BaseDataGridStore } from '@/src/stores/GridStore'
import type { RootStore } from '@/src/stores/RootStore'

/**
 * Store for managing all standard charges across all contracts
 * Similar to ContractChargesStore but not tied to a specific contract
 * Includes payer filter since charges span multiple contracts/payers
 */
export class AllStandardChargesStore extends ContractChargesStore {
  /**
   * Constructs a new AllStandardChargesStore instance
   * Includes payer filter since this view spans multiple contracts/payers
   */
  constructor(rootStore: RootStore) {
    // Create filter configs with payer filter included
    const filterConfigs = ContractChargesStore._createFilterConfigs(
      rootStore,
      null,
      true // Include payer filter for all charges view
    )

    // Pass null as contractId and custom filterConfigs to parent
    super(rootStore, null, filterConfigs)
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

    // Return rows with total count from pagination metadata
    const totalRows =
      response.metadata.pagination?.type === 'offset'
        ? response.metadata.pagination.total
        : responseEntity.totalCount

    return {
      rows: responseEntity.charges,
      totalRows
    }
  }
}
