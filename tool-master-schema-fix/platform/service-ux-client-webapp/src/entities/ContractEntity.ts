import { match } from 'ts-pattern'
import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import type { Nullish } from '@/service-design-system/lib/helpers'

const VIEW_RELATED_CLAIMS_ENABLED = false // Placeholder, not ready yet
export type ContractAction =
  | 'delete'
  | 'deactivate'
  | 'activate'
  | 'viewRelatedClaims'
  | 'edit'

/**
 * Statuses editable via the Edit Contract drawer. Excludes created/uploading/
 * uploading-error/processing/processing-error, which are still resumed through
 * the CreateContractRoute upload flow instead.
 */
const EDITABLE_CONTRACT_STATUSES: ContractDomain.ContractStatusEnum[] = [
  'draft',
  'active',
  'inactive',
  'expired'
]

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
   * Get the contract name
   */
  get contractName(): string {
    return this.rawContract.contract_name
  }

  /**
   * Get the payer ID
   */
  get payerId(): Nullish<string> {
    return this.rawContract.payer_id
  }

  /**
   * Get the denormalized payer display name (resolved from payer_id by the
   * backend). Preferred over payerId for display/filtering so the grid does not
   * need to resolve the name via a per-row payers lookup.
   */
  get payerName(): Nullish<string> {
    return this.rawContract.payer_name
  }

  /**
   * Get the organization IDs
   */
  get organizationIds(): string[] {
    return this.rawContract.organization_ids || []
  }

  /**
   * Get the effective start date
   */
  get effectiveDateStart(): Nullish<string> {
    return this.rawContract.effective_date_start
  }

  /**
   * Get the effective end date
   */
  get endDate(): Nullish<string> {
    return this.rawContract.effective_date_end
  }

  /**
   * Get the effective end date
   */
  get effectiveDateEnd(): Nullish<string> {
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
   * Get effective date as Date object
   */
  get effectiveDateAsDate(): Nullish<Date> {
    return this.rawContract.effective_date_start
      ? new Date(this.rawContract.effective_date_start)
      : null
  }

  /**
   * Get end date as Date object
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
        () =>
          (this.status === 'draft' || this.status === 'inactive') &&
          this.organizationIds.length > 0
      )
      .with('viewRelatedClaims', () => VIEW_RELATED_CLAIMS_ENABLED) // Placeholder, implement actual logic based on permissions or contract properties
      .with(
        'edit',
        () => !!this.status && EDITABLE_CONTRACT_STATUSES.includes(this.status)
      )
      .exhaustive()
  }
}
