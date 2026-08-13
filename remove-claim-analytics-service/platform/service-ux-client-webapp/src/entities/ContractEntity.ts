import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'

/**
 * Entity class that wraps ContractDomain.TruePayContract and provides camelCase accessors.
 * This acts as a buffer between the TruePay snake_case schema and the frontend code,
 * making future schema changes less impactful.
 */
export class ContractEntity {
  private readonly rawContract: ContractDomain.TruePayContract

  constructor(contract: ContractDomain.TruePayContract) {
    this.rawContract = contract
  }

  /**
   * Get the contract ID
   */
  get id(): string {
    return this.rawContract.id
  }

  /**
   * Get the contract name (camelCase accessor)
   */
  get contractName(): string {
    return this.rawContract.contract_name
  }

  /**
   * Get the contract name (snake_case accessor)
   */
  get contract_name(): string {
    return this.rawContract.contract_name
  }

  /**
   * Get the payer ID (camelCase accessor)
   */
  get payer(): string {
    return this.rawContract.payer_id
  }

  /**
   * Get the payer ID (snake_case accessor)
   */
  get payer_id(): string {
    return this.rawContract.payer_id
  }

  /**
   * Get the organization IDs (camelCase accessor)
   */
  get organizationIds(): string[] {
    return this.rawContract.organization_ids || []
  }

  /**
   * Get the organization IDs (snake_case accessor)
   */
  get organization_ids(): string[] {
    return this.rawContract.organization_ids || []
  }

  /**
   * Get the effective start date (camelCase accessor)
   */
  get effectiveDate(): string {
    return this.rawContract.effective_date_start
  }

  /**
   * Get the effective start date (snake_case accessor)
   */
  get effective_date_start(): string {
    return this.rawContract.effective_date_start
  }

  /**
   * Get the effective end date (camelCase accessor)
   */
  get endDate(): string {
    return this.rawContract.effective_date_end
  }

  /**
   * Get the effective end date (snake_case accessor)
   */
  get effective_date_end(): string {
    return this.rawContract.effective_date_end
  }

  /**
   * Get the contract status
   */
  get status(): ContractDomain.ContractStatusEnum {
    return this.rawContract.status
  }

  /**
   * Get the CMS metadata (if available)
   */
  get cms(): ContractDomain.TruePayContract['cms'] {
    return this.rawContract.cms
  }

  /**
   * Get the raw TruePay contract data
   */
  get raw(): ContractDomain.TruePayContract {
    return this.rawContract
  }

  /**
   * Get effective date as Date object (for camelCase)
   */
  get effectiveDateAsDate(): Date {
    return new Date(this.rawContract.effective_date_start)
  }

  /**
   * Get end date as Date object (for camelCase)
   */
  get endDateAsDate(): Date {
    return new Date(this.rawContract.effective_date_end)
  }
}
