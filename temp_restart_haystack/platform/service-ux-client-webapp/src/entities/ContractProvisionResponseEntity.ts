import type { Nullish } from '@/library-common-resources/types/helpers'
import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import { ContractProvisionEntity } from './ContractProvisionEntity'

/**
 * Response entity that wraps the contract provisions list response
 * Provides structured access to paginated provision data
 */
export class ContractProvisionResponseEntity {
  private response: ContractDomain.ContractProvisionsGetResponse

  constructor(response: ContractDomain.ContractProvisionsGetResponse) {
    this.response = response
  }

  /**
   * Gets the total count of provisions
   */
  get totalCount(): number {
    return this.response.metadata.pagination?.size ?? 0
  }

  /**
   * Gets the provision entities
   */
  get provisions(): ContractProvisionEntity[] {
    return this.response.data.map(
      provision => new ContractProvisionEntity(provision)
    )
  }

  /**
   * Gets the cursor for bookmark pagination
   */
  get cursor(): Nullish<string> {
    if (this.response.metadata.pagination?.type === 'cursor') {
      return this.response.metadata.pagination.cursor
    }

    return null
  }

  /**
   * Gets the raw response data
   */
  get raw(): ContractDomain.ContractProvisionsGetResponse {
    return this.response
  }
}
