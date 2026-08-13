import { action, computed, makeObservable, observable } from 'mobx'
import { Schemas } from '@/library-common-resources/schemas'
import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import type { ValidationError } from '@/src/types/validation'

/**
 * Contract provision form field names
 */
export type ProvisionFormField = 'planType' | 'description' | 'payer'

/**
 * Validation error codes for provision form
 */
export enum ProvisionValidationErrorCode {
  REQUIRED = 'REQUIRED'
}

/**
 * Validation error for a provision form field
 */
export type ProvisionValidationError = ValidationError<
  ProvisionFormField,
  ProvisionValidationErrorCode
>

/**
 * Field validation state (for individual field error display)
 */
export interface ProvisionFieldValidation {
  isInvalid: boolean
  errorMessage: string
}

/**
 * Entity for managing the state of a new contract provision being created
 * Provides validation and conversion to API payload format
 */
export class NewContractProvisionEntity {
  @observable private $planType: string = ''
  @observable private $description: string = ''
  @observable private $payerId: string = ''
  @observable private $validationErrors: Partial<
    Record<ProvisionFormField, string>
  > = {}

  private readonly contractId: string

  constructor(contractId: string, payerId: string = '') {
    this.contractId = contractId
    this.$payerId = payerId
    makeObservable(this)
  }

  /**
   * Gets the plan type
   */
  @computed
  get planType(): string {
    return this.$planType
  }

  /**
   * Gets the description
   */
  @computed
  get description(): string {
    return this.$description
  }

  /**
   * Gets the payer ID
   */
  @computed
  get payerId(): string {
    return this.$payerId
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
    this.clearValidationError('payer')
  }

  /**
   * Resets the form to initial state
   */
  @action
  reset(): void {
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
    return this.$planType.trim() !== '' || this.$description.trim() !== ''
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
  get fieldValidation(): Record<ProvisionFormField, ProvisionFieldValidation> {
    return {
      planType: {
        isInvalid: this.getFieldError('planType') !== '',
        errorMessage: this.getFieldError('planType')
      },
      description: {
        isInvalid: this.getFieldError('description') !== '',
        errorMessage: this.getFieldError('description')
      },
      payer: {
        isInvalid: this.getFieldError('payer') !== '',
        errorMessage: this.getFieldError('payer')
      }
    }
  }

  /**
   * Gets the error message for a specific field
   * @param field The field to get the error for
   * @returns The error message or empty string if no error
   */
  getFieldError(field: ProvisionFormField): string {
    return this.$validationErrors[field] ?? ''
  }

  /**
   * Validates the current form state and updates field validation
   * Returns true if all required fields are valid
   * Note: payerId is not validated here as it's set from context, not user input
   */
  @action
  validate(): ProvisionValidationError[] {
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
  private clearValidationError(field: ProvisionFormField): void {
    delete this.$validationErrors[field]
  }

  /**
   * Get validation errors for all fields
   * @private
   */
  private _getValidationErrors(): ProvisionValidationError[] {
    const errors: ProvisionValidationError[] = []

    // Validate plan type
    if (this.$planType.trim() === '') {
      errors.push({
        field: 'planType',
        code: ProvisionValidationErrorCode.REQUIRED,
        message: 'Plan type is required'
      })
    }

    // Validate description
    if (this.$description.trim() === '') {
      errors.push({
        field: 'description',
        code: ProvisionValidationErrorCode.REQUIRED,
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
   * Validates the current form state
   */
  @computed
  get isValid(): boolean {
    return (
      this.$planType.trim() !== '' &&
      this.$description.trim() !== '' &&
      this.$payerId.trim() !== ''
    )
  }

  /**
   * Converts to API payload format (snake_case)
   */
  toPayload(): Omit<ContractDomain.ContractProvision, 'id'> {
    return {
      contract_id: this.contractId,
      payer_id: this.$payerId,
      plan_type: this
        .$planType as ContractDomain.ContractProvision['plan_type'],
      description: this.$description
    }
  }

  /**
   * Gets available plan type options from schema
   */
  static getPlanTypeOptions(): Array<{ value: string; label: string }> {
    const planTypeEnum = Schemas.validators.contractProvision.shape.plan_type
    return planTypeEnum.options.map(value => ({
      value,
      label: value
    }))
  }
}
