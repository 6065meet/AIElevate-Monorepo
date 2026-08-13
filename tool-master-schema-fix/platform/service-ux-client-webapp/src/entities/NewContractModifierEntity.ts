import { Schemas } from '@/library-common-resources/schemas'
import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import type { ValidationError } from '@/src/types/validation'

/**
 * Contract modifier form field names
 */
export type ModifierFormField =
  | 'modifierDescription'
  | 'modifierCode'
  | 'licenseNumber'
  | 'planType'
  | 'payerModifierDescription'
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
    public modifierDescription: string = '',
    public modifierCode: string = '',
    public licenseNumber: string = '',
    public planType: string = '',
    public payerModifierDescription: string = '',
    public payerId: string = ''
  ) {}

  /**
   * Validates the form data and returns validation errors
   * @param t - Translation function to get localized error messages
   */
  validate(t: (key: string) => string): ModifierValidationError[] {
    const errors: ModifierValidationError[] = []

    if (this.modifierDescription.trim() === '') {
      errors.push({
        field: 'modifierDescription',
        code: ModifierValidationErrorCode.REQUIRED,
        message: t(
          'routes.truePay.contractDetails.contractId.modifiers.drawer.fields.modifierDescription.requiredMessage'
        )
      })
    }

    if (this.modifierCode.trim() === '') {
      errors.push({
        field: 'modifierCode',
        code: ModifierValidationErrorCode.REQUIRED,
        message: t(
          'routes.truePay.contractDetails.contractId.modifiers.drawer.fields.modifierCode.requiredMessage'
        )
      })
    }

    if (this.planType.trim() === '') {
      errors.push({
        field: 'planType',
        code: ModifierValidationErrorCode.REQUIRED,
        message: t(
          'routes.truePay.contractDetails.contractId.modifiers.drawer.fields.planType.requiredMessage'
        )
      })
    }

    if (this.payerModifierDescription.trim() === '') {
      errors.push({
        field: 'payerModifierDescription',
        code: ModifierValidationErrorCode.REQUIRED,
        message: t(
          'routes.truePay.contractDetails.contractId.modifiers.drawer.fields.payerModifierDescription.requiredMessage'
        )
      })
    }

    return errors
  }

  /**
   * Checks if all required fields are filled
   */
  isValid(): boolean {
    return (
      this.modifierDescription.trim() !== '' &&
      this.modifierCode.trim() !== '' &&
      this.planType.trim() !== '' &&
      this.payerModifierDescription.trim() !== '' &&
      this.payerId.trim() !== ''
    )
  }

  /**
   * Checks if any fields have values
   */
  hasValues(): boolean {
    return (
      this.modifierDescription.trim() !== '' ||
      this.modifierCode.trim() !== '' ||
      this.licenseNumber.trim() !== '' ||
      this.planType.trim() !== '' ||
      this.payerModifierDescription.trim() !== ''
    )
  }

  /**
   * Converts to API payload format (snake_case)
   */
  toPayload(): Omit<ContractDomain.ContractModifier, 'id'> {
    const payload: Omit<ContractDomain.ContractModifier, 'id'> = {
      contract_id: this.contractId,
      modifier_code: this.modifierCode,
      modifier_description: this.modifierDescription,
      payer_id: this.payerId,
      // Assertion required: planType is a free-form string form field, but its
      // values come from a picker populated by the same zod enum (see
      // getPlanTypeOptions), so it is one of the enum values by construction.
      plan_type: this.planType as ContractDomain.ContractModifier['plan_type'],
      payer_modifier_description: this.payerModifierDescription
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
