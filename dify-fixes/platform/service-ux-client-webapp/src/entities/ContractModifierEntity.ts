import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'

/**
 * Entity class that wraps contract modifier data.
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
  get id(): string {
    return this.data.id
  }

  /**
   * Gets the modifier label
   */
  get modifier(): string {
    return this.data.modifier
  }

  /**
   * Gets the license number
   */
  get licenseNumber(): string {
    return this.data.licenseNumber
  }

  /**
   * Gets the payer name
   */
  get payer(): string {
    return this.data.payer
  }

  /**
   * Gets the plan type
   */
  get plan(): string {
    return this.data.plan
  }

  /**
   * Gets the description
   */
  get description(): string {
    return this.data.description
  }

  /**
   * Gets the errors array (if any)
   */
  get errors(): ContractDomain.ModifierError[] | undefined {
    return this.data.errors
  }

  /**
   * Gets the raw modifier data
   */
  get raw(): ContractDomain.ContractModifier {
    return this.data
  }
}
