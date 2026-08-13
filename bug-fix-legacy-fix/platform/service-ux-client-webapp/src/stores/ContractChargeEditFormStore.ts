import { action, computed, makeObservable, observable } from 'mobx'
import { Schemas } from '@/library-common-resources/schemas'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import { BaseStore } from '@/src/stores/BaseStore'
import type { RootStore } from '@/src/stores/RootStore'
import type { FieldToFocus } from '@/src/utils/focusFieldValidation'
import { focusOnField } from '@/src/utils/focusFieldValidation'

/**
 * Form data for editing a contract charge
 * All fields are stored as strings to simplify form input handling
 * Numeric values are converted during save operation
 */
export interface ContractChargeEditFormData {
  codeType: string
  code: string
  payerId: string
  description: string
  contractedRate: string
  plan: string
  methodology: string
  standardChargeAlgorithm: string
  setting: string
  minimumCharge: string
  maximumCharge: string
  estimatedAmount: string
  discountedCash: string
  grossCharge: string
  drugUnitOfMeasurement: string
  drugTypeOfMeasurement: string
  additionalGenericNotes: string
  additionalPayerNotes: string
}

/**
 * Validation state for form fields
 */
export interface FormFieldValidation {
  [field: string]: {
    isInvalid: boolean
    errorMessage: string
  }
}

/**
 * Option for a dropdown/select field
 */
export interface FormFieldOption {
  id: string
  name: string
}

/**
 * Schema-derived options for form fields
 */
export interface FormFieldOptions {
  codeTypeOptions: FormFieldOption[]
  settingOptions: FormFieldOption[]
  planTypeOptions: FormFieldOption[]
  methodologyOptions: FormFieldOption[]
  drugTypeOptions: FormFieldOption[]
}

/**
 * Helper function to create a type-safe array of all keys from an interface
 * This ensures compile-time validation that all fields are included
 */
function createFormFieldsArray<T>() {
  return <K extends keyof T>(fields: readonly K[]): readonly K[] => {
    // Type assertion to ensure we have all keys
    const _ = fields as readonly K[] & {
      length: keyof T extends K ? unknown : never
    }
    return fields
  }
}

/**
 * All fields in the ContractChargeEditFormData interface
 * Used for iterating over form fields without Object.keys()
 * TypeScript will error if any field is missing or misspelled
 */
const ALL_FORM_FIELDS = createFormFieldsArray<ContractChargeEditFormData>()([
  'codeType',
  'code',
  'payerId',
  'description',
  'contractedRate',
  'plan',
  'methodology',
  'standardChargeAlgorithm',
  'setting',
  'minimumCharge',
  'maximumCharge',
  'estimatedAmount',
  'discountedCash',
  'grossCharge',
  'drugUnitOfMeasurement',
  'drugTypeOfMeasurement',
  'additionalGenericNotes',
  'additionalPayerNotes'
] as const)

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
      drugUnitOfMeasurement: charge.drugUnitOfMeasurement || '',
      drugTypeOfMeasurement: charge.drugTypeOfMeasurement || '',
      additionalGenericNotes: charge.additionalGenericNotes || '',
      additionalPayerNotes: charge.additionalPayerNotes || ''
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
    this.$formData = {
      codeType: '',
      code: '',
      payerId: payerId || '',
      description: '',
      contractedRate: '',
      plan: '',
      methodology: '',
      standardChargeAlgorithm: '',
      setting: '',
      minimumCharge: '',
      maximumCharge: '',
      estimatedAmount: '',
      discountedCash: '',
      grossCharge: '',
      drugUnitOfMeasurement: '',
      drugTypeOfMeasurement: '',
      additionalGenericNotes: '',
      additionalPayerNotes: ''
    }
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
      drugUnitOfMeasurement: charge.drugUnitOfMeasurement || '',
      drugTypeOfMeasurement: charge.drugTypeOfMeasurement || '',
      additionalGenericNotes: charge.additionalGenericNotes || '',
      additionalPayerNotes: charge.additionalPayerNotes || ''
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
   * Extracts enum options from the schema to prevent drift
   * Uses the store's translation function for localized drug type names
   */
  @computed
  get formFieldOptions(): FormFieldOptions {
    const chargeSchema = Schemas.validators.contractStandardCharge.shape

    // Extract code type options from schema enum
    const codeTypeValues = chargeSchema.code_type.options
    const codeTypeOptions = codeTypeValues.map(value => ({
      id: value,
      name: value
    }))

    // Extract setting options from schema enum
    const settingValues = chargeSchema.setting.options
    const settingOptions = settingValues.map(value => ({
      id: value,
      name: value.charAt(0).toUpperCase() + value.slice(1) // Capitalize first letter
    }))

    // Extract plan type options from schema enum
    const planTypeValues = chargeSchema.plan_type.options
    const planTypeOptions = planTypeValues.map(value => ({
      id: value,
      name: value
    }))

    // Extract methodology options from schema enum
    const methodologyValues = chargeSchema.methodology.options
    const methodologyOptions = methodologyValues.map(value => ({
      id: value,
      // Format the display name (capitalize first letter of each word)
      name: value
        .split(' ')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ')
    }))

    // Extract drug type of measurement options from the union of literals in the schema
    // Note: drug_type_of_measurement is defined as a union of literals wrapped in .optional() (not z.enum)
    const drugTypeSchema = chargeSchema.drug_type_of_measurement.unwrap()
    const drugTypeValues = drugTypeSchema.options
      .map((option: { value?: unknown }) => option.value)
      .filter(
        (value: unknown): value is string =>
          value !== null && typeof value === 'string'
      ) as readonly string[]

    // Translation key prefix for drug types
    const drugTypeKeyPrefix =
      'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.summary.drugTypes'

    const drugTypeOptions = drugTypeValues.map(value => ({
      id: value,
      // Use translation for drug type names with fallback to value
      // biome-ignore lint/suspicious/noExplicitAny: Dynamic translation key requires any type
      name: this.t(`${drugTypeKeyPrefix}.${value}` as any) || value
    }))

    return {
      codeTypeOptions,
      settingOptions,
      planTypeOptions,
      methodologyOptions,
      drugTypeOptions
    }
  }

  /**
   * Private Methods
   */

  /**
   * Static Methods
   */
}
