import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import { dateFormatter } from '../libs/helpers/dates'
import { PayerEntity } from './PayerEntity'

/**
 * Entity class that wraps contract details data.
 * Provides public accessors to contract properties, acting as a buffer
 * between the raw schema and the front-end code to prevent breaking changes.
 */
export class ContractDetailsEntity {
  private data: ContractDomain.Contract

  constructor(data: ContractDomain.Contract) {
    this.data = data
  }

  /**
   * Gets the contract ID
   */
  get id(): string {
    return this.data.id
  }

  /**
   * Gets the contract name
   */
  get contractName(): string {
    return this.data.contractName
  }

  /**
   * Gets the payer name
   */
  get payer(): string {
    return this.data.payer
  }

  /**
   * Gets the payer entity
   */
  get payerEntity(): PayerEntity {
    return new PayerEntity({
      id: this.data.payer,
      name: this.data.payer
    })
  }

  /**
   * Gets the provider name
   */
  get provider(): string {
    return this.data.provider
  }

  /**
   * Gets the organization IDs associated with this contract
   */
  get organizationIds(): string[] {
    return this.data.organizationIds
  }

  /**
   * Gets the effective date in ISO format
   */
  get effectiveDate(): string {
    return this.data.effectiveDate
  }

  /**
   * Gets the formatted effective date for display
   */
  get effectiveDateDisplay(): string {
    return dateFormatter(this.data.effectiveDate).display()
  }

  /**
   * Gets the end date in ISO format
   */
  get endDate(): string {
    return this.data.endDate
  }

  /**
   * Gets the formatted end date for display
   */
  get endDateDisplay(): string {
    return dateFormatter(this.data.endDate).display()
  }

  /**
   * Gets the contract status (active, draft, expired, inactive)
   */
  get status(): ContractDomain.ContractStatusEnum {
    return this.data.status
  }

  /**
   * Gets the created at timestamp if available
   */
  get createdAt(): string | undefined {
    return this.data.createdAt
  }

  /**
   * Gets the formatted created at date for display
   */
  get createdAtDisplay(): string {
    if (!this.data.createdAt) return '-'
    return dateFormatter(this.data.createdAt).display()
  }

  /**
   * Gets the internal status (missingContract, uploadInProgress, processing, draft, published)
   */
  get internalStatus(): ContractDomain.Contract['_status'] {
    return this.data._status
  }

  /**
   * Gets the upload URL if the contract is in 'missingContract' status
   */
  get uploadUrl(): string | undefined {
    return this.data._uploadUrl
  }

  /**
   * Checks if the contract is currently being processed
   */
  get isProcessing(): boolean {
    return (
      this.data._status === 'uploadInProgress' ||
      this.data._status === 'processing'
    )
  }

  /**
   * Checks if the contract is in draft status (editable)
   */
  get isDraft(): boolean {
    return this.data._status === 'draft'
  }

  /**
   * Checks if the contract is published (read-only)
   */
  get isPublished(): boolean {
    return this.data._status === 'published'
  }

  /**
   * Checks if the contract is missing (needs upload)
   */
  get isMissingContract(): boolean {
    return this.data._status === 'missingContract'
  }

  /**
   * Gets the raw contract data (use sparingly)
   */
  getRawData(): ContractDomain.Contract {
    return this.data
  }
}
