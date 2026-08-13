import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import { ContractChargeResponseEntity } from '@/src/entities/ContractChargeResponseEntity'
import { ContractChargesStore } from '@/src/stores/ContractChargesStore'
import type { RootStore } from '@/src/stores/RootStore'

/**
 * Store for managing all standard charges across all contracts
 * Similar to ContractChargesStore but not tied to a specific contract
 */
export class AllStandardChargesStore extends ContractChargesStore {
  /**
   * Constructs a new AllStandardChargesStore instance
   */
  constructor(rootStore: RootStore) {
    // Pass null as contractId since this store is not tied to a specific contract
    // The fetchRows method is overridden to use the all-charges endpoint
    super(rootStore, null)
  }

  /**
   * Fetches all standard charges across all contracts
   * Uses the dedicated /contracts/charges endpoint
   */
  async fetchRows(
    startRow: number,
    pageSize: number
  ): Promise<{ rows: ContractChargeEntity[]; totalRows: number }> {
    // Fetch all charges from the backend (no pagination/filtering/sorting)
    const response = await this.environment.contractsRestService.getAllCharges()

    const responseEntity = new ContractChargeResponseEntity(response)

    // Return all rows - AG Grid will handle client-side pagination/filtering/sorting
    return {
      rows: responseEntity.charges,
      totalRows: responseEntity.totalCount
    }
  }
}
