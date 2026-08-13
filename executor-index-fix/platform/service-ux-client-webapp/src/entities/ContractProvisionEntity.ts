import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'

/**
 * Entity class that wraps contract provision data.
 * Provides public accessors to provision properties, acting as a buffer
 * between the raw schema and the front-end code to prevent breaking changes.
 */
export class ContractProvisionEntity {
  private data: ContractDomain.ContractProvision

  constructor(data: ContractDomain.ContractProvision) {
    this.data = data
  }

  /**
   * Gets the provision ID
   */
  get id(): string {
    return this.data.id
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
  get errors(): ContractDomain.ProvisionError[] | undefined {
    return this.data.errors
  }

  /**
   * Checks if the provision has any errors
   */
  get hasErrors(): boolean {
    return (this.data.errors?.length ?? 0) > 0
  }

  /**
   * Gets the raw provision data
   */
  get raw(): ContractDomain.ContractProvision {
    return this.data
  }
}
