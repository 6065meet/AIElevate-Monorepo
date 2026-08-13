import type { CalendarDate } from '@internationalized/date'
import { action, computed, makeObservable, observable } from 'mobx'
import { dateValueDateToISODateString } from '@/src/libs/helpers/dates'
import { BaseStore } from '@/src/stores/BaseStore'
import type { RootStore } from '@/src/stores/RootStore'

/**
 * Store for managing contract creation state
 * This is a top-level store focused on the contract creation workflow
 */
export class ContractsCreateStore extends BaseStore {
  @observable private $contractName = ''
  @observable private $payer = ''
  @observable private $organization: string[] = []
  @observable private $effectiveDate: CalendarDate | null = null
  @observable private $endDate: CalendarDate | null = null
  @observable private $contractNameError = ''
  @observable private $payerError = ''
  @observable private $organizationError = ''
  @observable private $effectiveDateError = ''
  @observable private $endDateError = ''

  constructor(rootStore: RootStore) {
    super(rootStore, null)
    makeObservable(this)
  }

  /**
   * Computed Properties
   */

  @computed
  get contractName(): string {
    return this.$contractName
  }

  @computed
  get payer(): string {
    return this.$payer
  }

  @computed
  get organization(): string[] {
    return this.$organization
  }

  @computed
  get effectiveDate(): CalendarDate | null {
    return this.$effectiveDate
  }

  @computed
  get endDate(): CalendarDate | null {
    return this.$endDate
  }

  /**
   * Get effective date as ISO string (YYYY-MM-DD) for API calls
   */
  @computed
  get effectiveDateISO(): string | null {
    return this.$effectiveDate
      ? dateValueDateToISODateString(this.$effectiveDate)
      : null
  }

  /**
   * Get end date as ISO string (YYYY-MM-DD) for API calls
   */
  @computed
  get endDateISO(): string | null {
    return this.$endDate ? dateValueDateToISODateString(this.$endDate) : null
  }

  /**
   * Validation error messages
   */
  @computed
  get contractNameError(): string {
    return this.$contractNameError
  }

  @computed
  get payerError(): string {
    return this.$payerError
  }

  @computed
  get organizationError(): string {
    return this.$organizationError
  }

  @computed
  get effectiveDateError(): string {
    return this.$effectiveDateError
  }

  @computed
  get endDateError(): string {
    return this.$endDateError
  }

  /**
   * Check if all required fields are valid
   */
  @computed
  get isValid(): boolean {
    return (
      this.$contractName.trim() !== '' &&
      this.$payer.trim() !== '' &&
      this.$organization.length > 0 &&
      this.$effectiveDate !== null &&
      this.$endDate !== null
    )
  }

  /**
   * Actions
   */

  @action
  setContractName(contractName: string): void {
    this.$contractName = contractName
    // Clear error when user starts typing
    if (contractName.trim() !== '') {
      this.$contractNameError = ''
    }
  }

  @action
  setPayer(payer: string): void {
    this.$payer = payer
    // Clear error when user makes a selection
    if (payer.trim() !== '') {
      this.$payerError = ''
    }
  }

  @action
  setOrganization(organization: string[]): void {
    this.$organization = organization
    // Clear error when user makes a selection
    if (organization.length > 0) {
      this.$organizationError = ''
    }
  }

  @action
  setEffectiveDate(effectiveDate: CalendarDate | null): void {
    this.$effectiveDate = effectiveDate
    // Clear error when user selects a date
    if (effectiveDate !== null) {
      this.$effectiveDateError = ''
    }
  }

  @action
  setEndDate(endDate: CalendarDate | null): void {
    this.$endDate = endDate
    // Clear error when user selects a date
    if (endDate !== null) {
      this.$endDateError = ''
    }
  }

  /**
   * Validate all required fields and set error messages
   * Returns true if all fields are valid
   */
  @action
  validate(): boolean {
    let isValid = true

    if (this.$contractName.trim() === '') {
      this.$contractNameError = this.t(
        'routes.truePay.contracts.create.contractDetails.contractNameError'
      )
      isValid = false
    } else {
      this.$contractNameError = ''
    }

    if (this.$payer.trim() === '') {
      this.$payerError = this.t(
        'routes.truePay.contracts.create.contractDetails.payerError'
      )
      isValid = false
    } else {
      this.$payerError = ''
    }

    if (this.$organization.length === 0) {
      this.$organizationError = this.t(
        'routes.truePay.contracts.create.contractDetails.organizationError'
      )
      isValid = false
    } else {
      this.$organizationError = ''
    }

    if (this.$effectiveDate === null) {
      this.$effectiveDateError = this.t(
        'routes.truePay.contracts.create.contractDetails.effectiveDateError'
      )
      isValid = false
    } else {
      this.$effectiveDateError = ''
    }

    if (this.$endDate === null) {
      this.$endDateError = this.t(
        'routes.truePay.contracts.create.contractDetails.endDateError'
      )
      isValid = false
    } else {
      this.$endDateError = ''
    }

    return isValid
  }

  /**
   * Clear all validation errors
   */
  @action
  clearErrors(): void {
    this.$contractNameError = ''
    this.$payerError = ''
    this.$organizationError = ''
    this.$effectiveDateError = ''
    this.$endDateError = ''
  }

  /**
   * Reset all form fields to their initial state
   */
  @action
  reset(): void {
    this.$contractName = ''
    this.$payer = ''
    this.$organization = []
    this.$effectiveDate = null
    this.$endDate = null
    this.clearErrors()
  }

  /**
   * Save contract as draft
   * Validates all required fields before saving
   */
  async saveDraft(): Promise<void> {
    // Validate required fields
    if (!this.validate()) {
      this.logger.warn('Cannot save draft: validation failed')
      return
    }

    try {
      this.logger.info('Saving draft contract', {
        contractName: this.$contractName,
        payer: this.$payer,
        organization: this.$organization,
        effectiveDate: this.effectiveDateISO,
        endDate: this.endDateISO
      })

      // TODO: Call API to save draft
      // await this.rootStore.environment.contractsRestService.createDraftContract(...)

      // Reset form after successful save
      this.reset()
    } catch (error) {
      this.logger.error('Failed to save draft contract', { error })
      throw error
    }
  }

  /**
   * Publish contract
   * Validates all required fields before publishing
   * Note: File validation is handled separately by the component
   */
  async publish(): Promise<void> {
    // Validate required fields
    if (!this.validate()) {
      this.logger.warn('Cannot publish: validation failed')
      return
    }

    try {
      this.logger.info('Publishing contract', {
        contractName: this.$contractName,
        payer: this.$payer,
        organization: this.$organization,
        effectiveDate: this.effectiveDateISO,
        endDate: this.endDateISO
      })

      // TODO: Call API to publish contract
      // await this.rootStore.environment.contractsRestService.createContract(...)

      // Reset form after successful publish
      this.reset()
    } catch (error) {
      this.logger.error('Failed to publish contract', { error })
      throw error
    }
  }

  /**
   * Download contract template CSV
   * TODO: Implement actual template download
   */
  @action
  downloadContractTemplate(): void {
    try {
      this.logger.info('Downloading contract template')

      // TODO: Implement CSV template download
      // This could involve:
      // 1. Fetching the template from an API endpoint
      // 2. Generating the CSV client-side
      // 3. Triggering a browser download

      // Placeholder implementation
      console.log('Downloading CSV template...')
    } catch (error) {
      this.logger.error('Failed to download contract template', { error })
      throw error
    }
  }
}
