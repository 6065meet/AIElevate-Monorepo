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
    if (!this.effectiveDateStart) {
      return null
    }

    return dateFormatter(this.effectiveDateStart).displayCalendarDate()
  }

  /**
   * Gets the formatted effective end date for display
   */
  get effectiveDateEndDisplay(): Nullish<string> {
    if (!this.effectiveDateEnd) {
      return null
    }

    return dateFormatter(this.effectiveDateEnd).displayCalendarDate()
  }

  /**
   * Checks if the contract is in draft status (editable)
   */
  get isDraft(): boolean {
    return this.status === 'draft'
  }

  /**
   * Checks if the contract is currently being processed
   */
  get isProcessing(): boolean {
    return this.status === 'processing'
  }

  /**
   * Checks if the contract is currently uploading a file
   */
  get isUploading(): boolean {
    return this.status === 'uploading'
  }

  /**
   * Checks if the contract has an upload error
   */
  get hasUploadError(): boolean {
    return this.status === 'uploading-error'
  }

  /**
   * Checks if the contract has a processing error
   */
  get hasProcessingError(): boolean {
    return this.status === 'processing-error'
  }

  /**
   * Checks if the contract needs upload or reupload
   * Returns true for created, uploading-error, or processing-error statuses
   */
  get needsUpload(): boolean {
    return (
      this.status === 'created' ||
      this.status === 'uploading-error' ||
      this.status === 'processing-error'
    )
  }

  /**
   * Gets the raw contract data (inherited from ContractEntity, use sparingly)
   * Alias for compatibility
   */
  getRawData(): ContractDomain.Contract {
    return this.raw
  }
}
