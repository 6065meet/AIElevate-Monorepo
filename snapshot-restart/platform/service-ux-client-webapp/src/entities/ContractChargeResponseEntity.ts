import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import type { Nullish } from '@/service-design-system/lib/helpers'
import { ContractChargeEntity } from './ContractChargeEntity'

/**
 * Response entity that wraps the contract charges list response
 * Provides structured access to paginated charge data
 */
export class ContractChargeResponseEntity {
  private response: ContractDomain.ContractStandardChargesGetResponse

  constructor(response: ContractDomain.ContractStandardChargesGetResponse) {
    this.response = response
  }

  /**
   * Gets the total count of charges
   */
  get totalCount(): number {
    return this.response.metadata.pagination?.size ?? 0
  }

  /**
   * Gets the charge entities
   */
  get charges(): ContractChargeEntity[] {
    return this.response.data.map(charge => new ContractChargeEntity(charge))
  }

  /**
   * Gets the search_after cursor for bookmark pagination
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
  get raw(): ContractDomain.ContractStandardChargesGetResponse {
    return this.response
  }
}
