import { match } from 'ts-pattern'
import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import type { Nullish } from '@/service-design-system/lib/helpers'

export type ContractAction = 'delete' | 'deactivate' | 'activate'

/**
 * Entity class that wraps ContractDomain.Contract and provides camelCase accessors.
 * This acts as a buffer between the TruePay snake_case schema and the frontend code,
 * making future schema changes less impactful.
 */
export class ContractEntity {
  private readonly rawContract: ContractDomain.Contract

  constructor(contract: ContractDomain.Contract) {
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
  get payer(): Nullish<string> {
    return this.rawContract.payer_id
  }

  /**
   * Get the payer ID (snake_case accessor)
   */
  get payer_id(): Nullish<string> {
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
  get effectiveDate(): Nullish<string> {
    return this.rawContract.effective_date_start
  }

  /**
   * Get the effective start date (snake_case accessor)
   */
  get effective_date_start(): Nullish<string> {
    return this.rawContract.effective_date_start
  }

  /**
   * Get the effective end date (camelCase accessor)
   */
  get endDate(): Nullish<string> {
    return this.rawContract.effective_date_end
  }

  /**
   * Get the effective end date (snake_case accessor)
   */
  get effective_date_end(): Nullish<string> {
    return this.rawContract.effective_date_end
  }

  /**
   * Get the contract status
   */
  get status(): Nullish<ContractDomain.ContractStatusEnum> {
    return this.rawContract.status
  }

  /**
   * Get the CMS metadata (if available)
   */
  get cms(): ContractDomain.Contract['cms'] {
    return this.rawContract.cms
  }

  /**
   * Get the raw TruePay contract data
   */
  get raw(): ContractDomain.Contract {
    return this.rawContract
  }

  /**
   * Get effective date as Date object (for camelCase)
   */
  get effectiveDateAsDate(): Nullish<Date> {
    return this.rawContract.effective_date_start
      ? new Date(this.rawContract.effective_date_start)
      : null
  }

  /**
   * Get end date as Date object (for camelCase)
   */
  get endDateAsDate(): Nullish<Date> {
    return this.rawContract.effective_date_end
      ? new Date(this.rawContract.effective_date_end)
      : null
  }

  get hospitalName(): Nullish<string> {
    return this.rawContract.cms?.hospital_name
  }

  /** Only used for the ag-grid column definitions */
  get actions(): undefined {
    return undefined
  }

  /**
   * Checks if a specific action is allowed on this contract
   * @param action - The action to check (delete, deactivate, activate)
   * @returns True if the action is allowed
   */
  allow(action: ContractAction): boolean {
    return match(action)
      .with(
        'delete',
        () => this.status !== 'processing' && this.status !== 'uploading'
      )
      .with('deactivate', () => this.status === 'active')
      .with(
        'activate',
        () => this.status === 'draft' || this.status === 'inactive'
      )
      .exhaustive()
  }
}
