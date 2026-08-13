import { action, computed, makeObservable, observable } from 'mobx'
import {
  type ContractChargeFormFieldOptions,
  getContractChargeFormFieldOptions
} from '@/src/components/routes/TruePayRoute/shared/formOptions'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import { BaseStore } from '@/src/stores/BaseStore'
import type { RootStore } from '@/src/stores/RootStore'
import type { FieldToFocus } from '@/src/utils/focusFieldValidation'
import { focusOnField } from '@/src/utils/focusFieldValidation'
import {
  ALL_FORM_FIELDS,
  type ContractChargeEditFormData,
  emptyFormData,
  type FormFieldValidation
} from './StandardChargeDetailStore.types'

// Re-export the canonical types so existing consumers keep working without changes
export type {
  ContractChargeEditFormData,
  FormFieldValidation
} from './StandardChargeDetailStore.types'

/**
 * Sub-store for managing contract charge edit drawer form state
 * Keeps form state separate from grid state for better separation of concerns
 */
export class ContractChargeEditFormStore extends BaseStore {
  @observable private $isEditMode: boolean = false
  @observable private $isCreateMode: boolean = false
  @observable private $isDuplicateMode: boolean = false
  @observable private $formData: ContractChargeEditFormData | null = null
  @observable private $isSaving: boolean = false
  @observable private $fieldValidation: FormFieldValidation = {}
  private $originalFormData: ContractChargeEditFormData | null = null

  /**
   * Constructs a new ContractChargeEditFormStore instance
   */
  constructor(rootStore: RootStore) {
    super(rootStore, null)
    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Computed Properties
   */

  /**
   * Gets the edit mode state
   */
  @computed
  get isEditMode(): boolean {
    return this.$isEditMode
  }

  /**
   * Gets the create mode state
   */
  @computed
  get isCreateMode(): boolean {
    return this.$isCreateMode
  }

  /**
   * Gets the duplicate mode state
   */
  @computed
  get isDuplicateMode(): boolean {
    return this.$isDuplicateMode
  }

  /**
   * Gets the edit form data
   */
  @computed
  get formData(): ContractChargeEditFormData | null {
    return this.$formData
  }

  /**
   * Gets the original form data (for comparison in duplicate mode)
   */
  @computed
  get originalFormData(): ContractChargeEditFormData | null {
    return this.$originalFormData
  }

  /**
   * Gets the saving state
   */
  @computed
  get isSaving(): boolean {
    return this.$isSaving
  }

  /**
   * Checks if there are unsaved changes in edit mode
   */
  @computed
  get hasUnsavedChanges(): boolean {
    if (!this.$isEditMode || !this.$formData || !this.$originalFormData) {
      return false
    }

    return ALL_FORM_FIELDS.some(
      field => this.$formData?.[field] !== this.$originalFormData?.[field]
    )
  }

  /**
   * Checks if any values have been entered in create mode
   * Returns true if any form field has a non-empty value
   * Excludes the payerId field since it's pre-populated from the contract
   */
  @computed
  get hasAnyValuesInCreateMode(): boolean {
    if (!this.$isCreateMode || !this.$formData || !this.$originalFormData) {
      return false
    }

    // Check if any field has changed from its original value
    // This properly handles the pre-populated payer ID
    return ALL_FORM_FIELDS.some(
      field => this.$formData?.[field] !== this.$originalFormData?.[field]
    )
  }

  /**
   * Gets the validation state for form fields
   */
  @computed
  get fieldValidation(): FormFieldValidation {
    return this.$fieldValidation
  }

  /**
   * Gets the first invalid field information for focus management
   * Only checks fields that are required by the schema
   */
  @computed
  get firstInvalidField(): FieldToFocus | null {
    // Define the order of fields to check (matches required fields from validateForm)
    const fieldsToValidate: (keyof ContractChargeEditFormData)[] = [
      'codeType',
      'code',
      'description',
      'payerId',
      'plan',
      'methodology',
      'setting'
    ]

    for (const field of fieldsToValidate) {
      if (this.$fieldValidation[field]?.isInvalid) {
        return {
          type: 'charge',
          index: 0,
          field
        }
      }
    }

    return null
  }

  /**
   * Actions
   */

  /**
   * Enters edit mode and initializes form data from a charge entity
   */
  @action
  enterEditMode(charge: ContractChargeEntity): void {
    this.$isEditMode = true
    this.$isCreateMode = false
    this.$formData = {
      codeType: charge.codeType || '',
      code: charge.code || '',
      payerId: charge.payerId || '',
      payerName: charge.payerName || '',
      description: charge.description || '',
      contractedRate: String(charge.contractedRate ?? ''),
      plan: charge.plan || '',
      methodology: charge.methodology || '',
      standardChargeAlgorithm: charge.standardChargeAlgorithm || '',
      setting: charge.setting || '',
      minimumCharge: String(charge.minimumCharge ?? ''),
      maximumCharge: String(charge.maximumCharge ?? ''),
      estimatedAmount: String(charge.estimatedAmount ?? ''),
      discountedCash: String(charge.discountedCash ?? ''),
      grossCharge: String(charge.grossCharge ?? ''),
      standardChargePercentage: String(charge.standardChargePercentage ?? ''),
      drugUnitOfMeasurement: charge.drugUnitOfMeasurement || '',
      drugTypeOfMeasurement: charge.drugTypeOfMeasurement || '',
      additionalGenericNotes: charge.additionalGenericNotes || '',
      additionalPayerNotes: charge.additionalPayerNotes || '',
      modifiers: charge.modifiers || ''
    }
    this.$originalFormData = { ...this.$formData }
  }

  /**
   * Enters create mode and initializes empty form data
   * @param payerId - Optional payer ID to pre-populate (typically from contract)
   */
  @action
  enterCreateMode(payerId?: string): void {
    this.$isEditMode = false
    this.$isCreateMode = true
    this.$isDuplicateMode = false
    this.$formData = emptyFormData({ payerId: payerId ?? '' })
    this.$originalFormData = { ...this.$formData }
  }

  /**
   * Enters duplicate mode and initializes form data from an existing charge
   * Similar to create mode, but pre-populates fields from the source charge
   * @param charge - The charge to duplicate
   */
  @action
  enterDuplicateMode(charge: ContractChargeEntity): void {
    this.$isEditMode = false
    this.$isCreateMode = true // Duplicate is treated as create mode
    this.$isDuplicateMode = true // Track that this is a duplicate operation
    this.$formData = {
      codeType: charge.codeType || '',
      code: charge.code || '',
      payerId: charge.payerId || '',
      payerName: charge.payerName || '',
      description: charge.description || '',
      contractedRate: String(charge.contractedRate ?? ''),
      plan: charge.plan || '',
      methodology: charge.methodology || '',
      standardChargeAlgorithm: charge.standardChargeAlgorithm || '',
      setting: charge.setting || '',
      minimumCharge: String(charge.minimumCharge ?? ''),
      maximumCharge: String(charge.maximumCharge ?? ''),
      estimatedAmount: String(charge.estimatedAmount ?? ''),
      discountedCash: String(charge.discountedCash ?? ''),
      grossCharge: String(charge.grossCharge ?? ''),
      standardChargePercentage: String(charge.standardChargePercentage ?? ''),
      drugUnitOfMeasurement: charge.drugUnitOfMeasurement || '',
      drugTypeOfMeasurement: charge.drugTypeOfMeasurement || '',
      additionalGenericNotes: charge.additionalGenericNotes || '',
      additionalPayerNotes: charge.additionalPayerNotes || '',
      modifiers: charge.modifiers || ''
    }
    this.$originalFormData = { ...this.$formData }
  }

  /**
   * Exits edit mode and clears form data
   */
  @action
  exitEditMode(): void {
    this.$isEditMode = false
    this.$isCreateMode = false
    this.$isDuplicateMode = false
    this.$formData = null
    this.$originalFormData = null
    this.$isSaving = false
    this.$fieldValidation = {} // Clear validation when exiting edit mode
  }

  /**
   * Updates a field in the edit form
   */
  @action
  updateFormField(
    field: keyof ContractChargeEditFormData,
    value: string
  ): void {
    if (!this.$formData) return

    this.$formData = {
      ...this.$formData,
      [field]: value
    }
  }

  /**
   * Sets a field value in both the form data and original form data during initialization
   * This is useful for pre-populating fields that shouldn't be marked as "changed"
   * (e.g., setting the payer ID from the contract context)
   */
  @action
  setInitialFormFieldValue(
    field: keyof ContractChargeEditFormData,
    value: string
  ): void {
    if (!this.$formData || !this.$originalFormData) return

    this.$formData = {
      ...this.$formData,
      [field]: value
    }
    this.$originalFormData = {
      ...this.$originalFormData,
      [field]: value
    }
  }

  /**
   * Sets the saving state
   */
  @action
  setSaving(saving: boolean): void {
    this.$isSaving = saving
  }

  /**
   * Marks the current form state as saved by syncing formData to originalFormData
   * This prevents unsaved changes prompt during navigation after user confirms discard
   */
  @action
  markAsSaved(): void {
    if (!this.$formData) return
    this.$originalFormData = { ...this.$formData }
  }

  /**
   * Validates all required fields based on the schema
   * Only validates fields that are required by the schema (not marked as .optional())
   * Returns true if all required fields are filled, false otherwise
   */
  @action
  validateForm(): boolean {
    if (!this.$formData) {
      return false
    }

    // Clear previous validation
    this.$fieldValidation = {}

    // Define required fields based on the schema
    // These are the only fields NOT marked as .optional() in the schema
    const requiredFields: (keyof ContractChargeEditFormData)[] = [
      'codeType', // code_type: required enum
      'code', // code: required string with min(1)
      'description', // description: required string with min(1)
      'payerId', // payer_id: required string
      'plan', // plan_type: required enum
      'methodology', // methodology: required enum
      'setting' // setting: required enum
    ]

    let isValid = true

    // Validate each required field
    for (const field of requiredFields) {
      const value = this.$formData[field]
      const isEmpty = !value || String(value).trim() === ''

      if (isEmpty) {
        this.$fieldValidation[field] = {
          isInvalid: true,
          errorMessage: this.t(
            'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.messages.fieldRequired'
          )
        }
        isValid = false
      }
    }

    // Validate optional percentage field if it has a value
    // Backend schema requires standard_charge_percentage to be a positive number when present
    if (this.$formData.standardChargePercentage) {
      const raw = this.$formData.standardChargePercentage.trim()
      const percentageValue = Number(raw)
      if (!Number.isFinite(percentageValue)) {
        this.$fieldValidation.standardChargePercentage = {
          isInvalid: true,
          errorMessage: this.t(
            'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.messages.percentageInvalidNumber'
          )
        }
        isValid = false
      } else if (percentageValue <= 0) {
        this.$fieldValidation.standardChargePercentage = {
          isInvalid: true,
          errorMessage: this.t(
            'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.messages.percentageOutOfRange'
          )
        }
        isValid = false
      }
    }

    return isValid
  }

  /**
   * Clears validation for a specific field
   */
  @action
  clearFieldValidation(field: keyof ContractChargeEditFormData): void {
    if (this.$fieldValidation[field]) {
      const newValidation = { ...this.$fieldValidation }
      delete newValidation[field]
      this.$fieldValidation = newValidation
    }
  }

  /**
   * Focuses the first invalid field using the global helper
   */
  focusFirstInvalidField(): void {
    const firstInvalid = this.firstInvalidField
    if (!firstInvalid) return

    focusOnField(firstInvalid)
  }

  /**
   * Extracts enum options from the schema to prevent drift.
   * MobX @computed handles memoization — no manual cache needed.
   */
  @computed
  get formFieldOptions(): ContractChargeFormFieldOptions {
    return getContractChargeFormFieldOptions(this.rootStore.i18nHelpers)
  }

  /**
   * Private Methods
   */

  /**
   * Static Methods
   */
}
