import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import { ContractModifierEntity } from './ContractModifierEntity'

/**
 * Response entity that wraps the contract modifiers list response
 * Provides structured access to paginated modifier data
 */
export class ContractModifierResponseEntity {
  private response: ContractDomain.ContractModifiersListResponse

  constructor(response: ContractDomain.ContractModifiersListResponse) {
    this.response = response
  }

  /**
   * Gets the total count of modifiers
   */
  get totalCount(): number {
    return this.response.totals.count
  }

  /**
   * Gets the modifier entities
   */
  get modifiers(): ContractModifierEntity[] {
    return this.response.docs.map(
      modifier => new ContractModifierEntity(modifier)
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
  get raw(): ContractDomain.ContractModifiersListResponse {
    return this.response
  }
}
