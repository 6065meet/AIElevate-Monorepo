import type { Nullish } from '@/library-common-resources/types/helpers'
import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import { dateFormatter } from '../libs/helpers/dates'
import { ContractEntity } from './ContractEntity'

/**
 * Entity class that wraps contract details data.
 * Extends ContractEntity to inherit camelCase accessors.
 * Provides additional computed properties for UI display.
 */
export class ContractDetailsEntity extends ContractEntity {
  /**
   * Gets the formatted effective start date for display
   */
  get effectiveDateStartDisplay(): Nullish<string> {
    if (!this.effective_date_start) {
      return null
    }

    return dateFormatter(this.effective_date_start).display()
  }

  /**
   * Gets the formatted effective end date for display
   */
  get effectiveDateEndDisplay(): Nullish<string> {
    if (!this.effective_date_end) {
      return null
    }

    return dateFormatter(this.effective_date_end).display()
  }

  /**
   * Checks if the contract is in draft status (editable)
   */
  get isDraft(): boolean {
    return this.status === 'draft'
  }

  /**
   * Checks if the contract is currently being processed
   * Note: TruePay schema doesn't have processing state, always returns false
   */
  get isProcessing(): boolean {
    return false
  }

  /**
   * Gets the raw contract data (inherited from ContractEntity, use sparingly)
   * Alias for compatibility
   */
  getRawData(): ContractDomain.Contract {
    return this.raw
  }
}
