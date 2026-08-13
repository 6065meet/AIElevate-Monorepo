import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import { dateFormatter } from '../libs/helpers/dates'
import { ContractEntity } from './ContractEntity'
import { PayerEntity } from './PayerEntity'

/**
 * Entity class that wraps contract details data.
 * Extends ContractEntity to inherit camelCase accessors.
 * Provides additional computed properties for UI display.
 */
export class ContractDetailsEntity extends ContractEntity {
  /**
   * Gets the payer entity
   */
  get payerEntity(): PayerEntity {
    return new PayerEntity({
      payer_id: this.payer_id,
      payer_name: this.payer_id
    })
  }

  /**
   * Gets the formatted effective start date for display
   */
  get effectiveDateStartDisplay(): string {
    return dateFormatter(this.effective_date_start).display()
  }

  /**
   * Gets the formatted effective end date for display
   */
  get effectiveDateEndDisplay(): string {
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
  getRawData(): ContractDomain.TruePayContract {
    return this.raw
  }
}
