import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import { ContractProvisionEntity } from './ContractProvisionEntity'

/**
 * Response entity that wraps the contract provisions list response
 * Provides structured access to paginated provision data
 */
export class ContractProvisionResponseEntity {
  private response: ContractDomain.ContractProvisionsListResponse

  constructor(response: ContractDomain.ContractProvisionsListResponse) {
    this.response = response
  }

  /**
   * Gets the total count of provisions
   */
  get totalCount(): number {
    return this.response.totals.count
  }

  /**
   * Gets the provision entities
   */
  get provisions(): ContractProvisionEntity[] {
    return this.response.docs.map(
      provision => new ContractProvisionEntity(provision)
    )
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
  get raw(): ContractDomain.ContractProvisionsListResponse {
    return this.response
  }
}
