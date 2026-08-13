import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'

/**
 * Entity class that wraps contract provision data.
 * Now uses TruePay schema directly from the backend (snake_case fields).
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
  get id() {
    return this.data.id ?? JSON.stringify(this.data)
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
  get plan() {
    return this.data.plan_type
  }

  /**
   * Gets the description
   */
  get description() {
    return this.data.description
  }

  /**
   * Gets the contract ID
   */
  get contractId() {
    return this.data.contract_id
  }

  /**
   * Gets the raw provision data
   */
  get raw(): ContractDomain.ContractProvision {
    return this.data
  }
}
