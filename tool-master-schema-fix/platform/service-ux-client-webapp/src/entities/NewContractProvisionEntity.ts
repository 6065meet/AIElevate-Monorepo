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
 * DTO for contract provision form data
 * Provides validation and conversion to API payload format
 * No state management - use ContractProvisionsStore for state
 */
export class NewContractProvisionEntity {
  constructor(
    public readonly contractId: string,
    public planType: string = '',
    public description: string = '',
    public payerId: string = ''
  ) {}

  /**
   * Validates the form data and returns validation errors
   * @param t - Translation function to get localized error messages
   */
  validate(t: (key: string) => string): ProvisionValidationError[] {
    const errors: ProvisionValidationError[] = []

    if (this.planType.trim() === '') {
      errors.push({
        field: 'planType',
        code: ProvisionValidationErrorCode.REQUIRED,
        message: t(
          'routes.truePay.contractDetails.contractId.provisions.drawer.fields.plan.requiredMessage'
        )
      })
    }

    if (this.description.trim() === '') {
      errors.push({
        field: 'description',
        code: ProvisionValidationErrorCode.REQUIRED,
        message: t(
          'routes.truePay.contractDetails.contractId.provisions.drawer.fields.description.requiredMessage'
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
      this.planType.trim() !== '' &&
      this.description.trim() !== '' &&
      this.payerId.trim() !== ''
    )
  }

  /**
   * Checks if any fields have values
   */
  hasValues(): boolean {
    return this.planType.trim() !== '' || this.description.trim() !== ''
  }

  /**
   * Converts to API payload format (snake_case)
   */
  toPayload(): Omit<ContractDomain.ContractProvision, 'id'> {
    return {
      contract_id: this.contractId,
      payer_id: this.payerId,
      // Assertion required: planType is a free-form string form field, but its
      // values come from a picker populated by the same zod enum (see
      // getPlanTypeOptions), so it is one of the enum values by construction.
      plan_type: this.planType as ContractDomain.ContractProvision['plan_type'],
      description: this.description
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
