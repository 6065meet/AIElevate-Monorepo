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
 * DTO for contract modifier form data
 * Provides validation and conversion to API payload format
 * No state management - use ContractModifiersStore for state
 */
export class NewContractModifierEntity {
  constructor(
    public readonly contractId: string,
    public modifier: string = '',
    public modifierCode: string = '',
    public licenseNumber: string = '',
    public planType: string = '',
    public description: string = '',
    public payerId: string = ''
  ) {}

  /**
   * Validates the form data and returns validation errors
   */
  validate(): ModifierValidationError[] {
    const errors: ModifierValidationError[] = []

    if (this.modifier.trim() === '') {
      errors.push({
        field: 'modifier',
        code: ModifierValidationErrorCode.REQUIRED,
        message: 'Modifier is required'
      })
    }

    if (this.modifierCode.trim() === '') {
      errors.push({
        field: 'modifierCode',
        code: ModifierValidationErrorCode.REQUIRED,
        message: 'Modifier code is required'
      })
    }

    if (this.planType.trim() === '') {
      errors.push({
        field: 'planType',
        code: ModifierValidationErrorCode.REQUIRED,
        message: 'Plan is required'
      })
    }

    if (this.description.trim() === '') {
      errors.push({
        field: 'description',
        code: ModifierValidationErrorCode.REQUIRED,
        message: 'Description is required'
      })
    }

    return errors
  }

  /**
   * Checks if all required fields are filled
   */
  isValid(): boolean {
    return (
      this.modifier.trim() !== '' &&
      this.modifierCode.trim() !== '' &&
      this.planType.trim() !== '' &&
      this.description.trim() !== '' &&
      this.payerId.trim() !== ''
    )
  }

  /**
   * Checks if any fields have values
   */
  hasValues(): boolean {
    return (
      this.modifier.trim() !== '' ||
      this.modifierCode.trim() !== '' ||
      this.licenseNumber.trim() !== '' ||
      this.planType.trim() !== '' ||
      this.description.trim() !== ''
    )
  }

  /**
   * Converts to API payload format (snake_case)
   */
  toPayload(): Omit<ContractDomain.ContractModifier, 'id'> {
    const payload: Omit<ContractDomain.ContractModifier, 'id'> = {
      contract_id: this.contractId,
      modifier_code: this.modifierCode,
      modifier_description: this.modifier,
      payer_id: this.payerId,
      plan_type: this.planType as ContractDomain.ContractModifier['plan_type'],
      payer_modifier_description: this.description
    }

    if (this.licenseNumber.trim() !== '') {
      payload.license_number = this.licenseNumber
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
