import type { Nullish } from '@/library-common-resources/types/helpers'
import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import { ContractModifierEntity } from './ContractModifierEntity'

/**
 * Response entity that wraps the contract modifiers list response
 * Provides structured access to paginated modifier data
 */
export class ContractModifierResponseEntity {
  private response: ContractDomain.ContractModifiersGetResponse

  constructor(response: ContractDomain.ContractModifiersGetResponse) {
    this.response = response
  }

  /**
   * Gets the total count of modifiers
   */
  get totalCount(): number {
    return this.response.metadata.pagination?.size ?? 0
  }

  /**
   * Gets the modifier entities
   */
  get modifiers(): ContractModifierEntity[] {
    return this.response.data.map(
      modifier => new ContractModifierEntity(modifier)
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
  get raw(): ContractDomain.ContractModifiersGetResponse {
    return this.response
  }
}
