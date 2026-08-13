import { action, computed, makeObservable, observable } from 'mobx'
import { Schemas } from '@/library-common-resources/schemas'
import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import type { ValidationError } from '@/src/types/validation'

/**
 * Contract modifier form field names
 */
export type ModifierFormField =
  | 'modifier'
  | 'modifierCode'
  | 'licenseNumber'
  | 'planType'
  | 'description'
  | 'payerId'

/**
 * Validation error codes for modifier form
 */
export enum ModifierValidationErrorCode {
  REQUIRED = 'REQUIRED'
}

/**
 * Validation error for a modifier form field
 */
export type ModifierValidationError = ValidationError<
  ModifierFormField,
  ModifierValidationErrorCode
>

/**
 * Field validation state (for individual field error display)
 */
export interface ModifierFieldValidation {
  isInvalid: boolean
  errorMessage: string
}

/**
 * Entity for managing the state of a new contract modifier being created
 * Provides validation and conversion to API payload format
 */
export class NewContractModifierEntity {
  @observable private $modifier: string = ''
  @observable private $modifierCode: string = ''
  @observable private $licenseNumber: string = ''
  @observable private $planType: string = ''
  @observable private $description: string = ''
  @observable private $payerId: string = ''
  @observable private $validationErrors: Partial<
    Record<ModifierFormField, string>
  > = {}

  private readonly contractId: string

  constructor(contractId: string, payerId: string = '') {
    this.contractId = contractId
    this.$payerId = payerId
    makeObservable(this)
  }

  /**
   * Gets the modifier (full display text)
   */
  get modifier(): string {
    return this.$modifier
  }

  /**
   * Gets the modifier code
   */
  get modifierCode(): string {
    return this.$modifierCode
  }

  /**
   * Gets the license number
   */
  get licenseNumber(): string {
    return this.$licenseNumber
  }

  /**
   * Gets the plan type
   */
  get planType(): string {
    return this.$planType
  }

  /**
   * Gets the description
   */
  get description(): string {
    return this.$description
  }

  /**
   * Gets the payer ID
   */
  get payerId(): string {
    return this.$payerId
  }

  /**
   * Sets the modifier (full display text)
   */
  @action
  setModifier(value: string): void {
    this.$modifier = value
    this.clearValidationError('modifier')
  }

  /**
   * Sets the modifier code
   */
  @action
  setModifierCode(value: string): void {
    this.$modifierCode = value
    this.clearValidationError('modifierCode')
  }

  /**
   * Sets the license number
   */
  @action
  setLicenseNumber(value: string): void {
    this.$licenseNumber = value
    this.clearValidationError('licenseNumber')
  }

  /**
   * Sets the plan type
   */
  @action
  setPlanType(value: string): void {
    this.$planType = value
    this.clearValidationError('planType')
  }

  /**
   * Sets the description
   */
  @action
  setDescription(value: string): void {
    this.$description = value
    this.clearValidationError('description')
  }

  /**
   * Sets the payer ID
   */
  @action
  setPayerId(value: string): void {
    this.$payerId = value
    this.clearValidationError('payerId')
  }

  /**
   * Resets the form to initial state
   */
  @action
  reset(): void {
    this.$modifier = ''
    this.$modifierCode = ''
    this.$licenseNumber = ''
    this.$planType = ''
    this.$description = ''
    this.$validationErrors = {}
    // Keep payerId as it's typically set from parent context
  }

  /**
   * Checks if the entity has unsaved changes
   */
  @computed
  get hasUnsavedChanges(): boolean {
    return (
      this.$modifier.trim() !== '' ||
      this.$modifierCode.trim() !== '' ||
      this.$licenseNumber.trim() !== '' ||
      this.$planType.trim() !== '' ||
      this.$description.trim() !== ''
    )
  }

  /**
   * Handler to reset entity state when leaving
   */
  handleLeave(): void {
    this.reset()
  }

  /**
   * Gets the validation state for form fields
   * Returns a Record mapping field names to their validation state
   */
  @computed
  get fieldValidation(): Record<ModifierFormField, ModifierFieldValidation> {
    return {
      modifier: {
        isInvalid: this.getFieldError('modifier') !== '',
        errorMessage: this.getFieldError('modifier')
      },
      modifierCode: {
        isInvalid: this.getFieldError('modifierCode') !== '',
        errorMessage: this.getFieldError('modifierCode')
      },
      licenseNumber: {
        isInvalid: this.getFieldError('licenseNumber') !== '',
        errorMessage: this.getFieldError('licenseNumber')
      },
      planType: {
        isInvalid: this.getFieldError('planType') !== '',
        errorMessage: this.getFieldError('planType')
      },
      description: {
        isInvalid: this.getFieldError('description') !== '',
        errorMessage: this.getFieldError('description')
      },
      payerId: {
        isInvalid: this.getFieldError('payerId') !== '',
        errorMessage: this.getFieldError('payerId')
      }
    }
  }

  /**
   * Gets the error message for a specific field
   * @param field The field to get the error for
   * @returns The error message or empty string if no error
   */
  getFieldError(field: ModifierFormField): string {
    return this.$validationErrors[field] ?? ''
  }

  /**
   * Validates the current form state and updates field validation
   * Returns an array of validation errors
   * Note: payerId is not validated here as it's set from context, not user input
   */
  @action
  validate(): ModifierValidationError[] {
    // Get validation errors
    const errors = this._getValidationErrors()

    // Convert array to object for storage
    this.$validationErrors = {}
    for (const error of errors) {
      this.$validationErrors[error.field] = error.message
    }

    return errors
  }

  /**
   * Clear all validation errors
   */
  @action
  clearErrors(): void {
    this.$validationErrors = {}
  }

  /**
   * Clear validation error for a specific field
   * @private
   */
  @action
  private clearValidationError(field: ModifierFormField): void {
    delete this.$validationErrors[field]
  }

  /**
   * Get validation errors for all fields
   * @private
   */
  private _getValidationErrors(): ModifierValidationError[] {
    const errors: ModifierValidationError[] = []

    // Validate modifier
    if (this.$modifier.trim() === '') {
      errors.push({
        field: 'modifier',
        code: ModifierValidationErrorCode.REQUIRED,
        message: 'Modifier is required'
      })
    }

    // Validate modifier code
    if (this.$modifierCode.trim() === '') {
      errors.push({
        field: 'modifierCode',
        code: ModifierValidationErrorCode.REQUIRED,
        message: 'Modifier code is required'
      })
    }

    // Validate plan type
    if (this.$planType.trim() === '') {
      errors.push({
        field: 'planType',
        code: ModifierValidationErrorCode.REQUIRED,
        message: 'Plan is required'
      })
    }

    // Validate description
    if (this.$description.trim() === '') {
      errors.push({
        field: 'description',
        code: ModifierValidationErrorCode.REQUIRED,
        message: 'Description is required'
      })
    }

    // PayerId is validated in isValid getter but not as a form field
    // since it's set from context, not user input

    return errors
  }

  /**
   * Validates the current form state
   * Returns true if all required fields are valid
   * @deprecated Use validate() instead for more detailed error information
   */
  validateForm(): boolean {
    const errors = this.validate()
    return errors.length === 0
  }

  /**
   * Clears validation for a specific field
   * @deprecated Use clearValidationError instead
   */
  @action
  clearFieldValidation(field: ModifierFormField): void {
    this.clearValidationError(field)
  }

  /**
   * Validates the current form state
   */
  get isValid(): boolean {
    return (
      this.$modifier.trim() !== '' &&
      this.$modifierCode.trim() !== '' &&
      this.$planType.trim() !== '' &&
      this.$description.trim() !== '' &&
      this.$payerId.trim() !== ''
    )
  }

  /**
   * Converts to API payload format (snake_case)
   */
  toPayload(): Omit<ContractDomain.ContractModifier, 'id'> {
    const payload: Omit<ContractDomain.ContractModifier, 'id'> = {
      contract_id: this.contractId,
      modifier_code: this.$modifierCode,
      modifier_description: this.$modifier,
      payer_id: this.$payerId,
      plan_type: this.$planType as ContractDomain.ContractModifier['plan_type'],
      payer_modifier_description: this.$description
    }

    // Only include license_number if it has a value (it's optional in schema)
    if (this.$licenseNumber.trim() !== '') {
      payload.license_number = this.$licenseNumber
    }

    return payload
  }

  /**
   * Gets available plan type options from schema
   */
  static getPlanTypeOptions(): Array<{ value: string; label: string }> {
    const planTypeEnum = Schemas.validators.contractModifier.shape.plan_type
    return planTypeEnum.options.map(value => ({
      value,
      label: value
    }))
  }
}
