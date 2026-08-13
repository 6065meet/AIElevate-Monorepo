import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'

/**
 * Entity class that wraps contract modifier data.
 * Now uses TruePay schema directly from the backend (snake_case fields).
 * Provides public accessors to modifier properties, acting as a buffer
 * between the raw schema and the front-end code to prevent breaking changes.
 */
export class ContractModifierEntity {
  private data: ContractDomain.ContractModifier

  constructor(data: ContractDomain.ContractModifier) {
    this.data = data
  }

  /**
   * Gets the modifier ID
   */
  get id() {
    return this.data.id ?? JSON.stringify(this.data)
  }

  /**
   * Gets the modifier description (main column)
   */
  get modifierDescription() {
    return this.data.modifier_description
  }

  /**
   * Gets the modifier code
   */
  get modifierCode() {
    return this.data.modifier_code
  }

  /**
   * Gets the license number
   */
  get licenseNumber() {
    return this.data.license_number
  }

  /**
   * Gets the payer ID
   */
  get payerId() {
    return this.data.payer_id
  }

  /**
   * Gets the plan type
   */
  get planType() {
    return this.data.plan_type
  }

  /**
   * Gets the payer modifier description
   */
  get payerModifierDescription() {
    return this.data.payer_modifier_description
  }

  /**
   * Gets the contract ID
   */
  get contractId() {
    return this.data.contract_id
  }

  /**
   * Gets the raw modifier data
   */
  get raw(): ContractDomain.ContractModifier {
    return this.data
  }
}
