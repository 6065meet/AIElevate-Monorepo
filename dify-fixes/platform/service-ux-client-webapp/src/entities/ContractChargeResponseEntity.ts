import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import { ContractChargeEntity } from './ContractChargeEntity'

/**
 * Response entity that wraps the contract charges list response
 * Provides structured access to paginated charge data
 */
export class ContractChargeResponseEntity {
  private response: ContractDomain.ContractChargesListResponse

  constructor(response: ContractDomain.ContractChargesListResponse) {
    this.response = response
  }

  /**
   * Gets the total count of charges
   */
  get totalCount(): number {
    return this.response.totals.count
  }

  /**
   * Gets the charge entities
   */
  get charges(): ContractChargeEntity[] {
    return this.response.docs.map(charge => new ContractChargeEntity(charge))
  }

  /**
   * Gets the search_after cursor for bookmark pagination
   */
  get searchAfter(): Array<string | number> | undefined {
    return this.response.searchAfter
  }

  /**
   * Gets the raw response data
   */
  get raw(): ContractDomain.ContractChargesListResponse {
    return this.response
  }
}
