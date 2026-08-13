import type { CalendarDate } from '@internationalized/date'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import type { ValidationError } from '@/src/types/validation'

/**
 * Form field names shared by any UI that edits a contract's own fields
 * (contract creation and contract editing). Excludes flow-specific fields
 * like file upload, which only the create flow has.
 */
export type ContractCommonFormField =
  | 'contractName'
  | 'payer'
  | 'organization'
  | 'effectiveDate'
  | 'endDate'

/**
 * Validation error codes for contract form fields
 */
export enum ContractValidationErrorCode {
  REQUIRED = 'REQUIRED',
  INVALID_DATE_RANGE = 'INVALID_DATE_RANGE',
  NOT_FOUND = 'NOT_FOUND',
  DUPLICATE_NAME = 'DUPLICATE_NAME'
}

export type ContractCommonValidationError = ValidationError<
  ContractCommonFormField,
  ContractValidationErrorCode
>

/**
 * Current values of the fields shared between contract creation and contract editing
 */
export interface ContractCommonFormValues {
  contractName: string
  payer: string
  organizationIds: string[]
  effectiveDate: CalendarDate | null
  endDate: CalendarDate | null
}

/**
 * Validates the fields shared between contract creation and contract editing:
 * contract name, payer, organizations, and effective/end dates.
 * @param firstOnly If true, returns after finding the first error (optimization for isValid checks)
 */
export function validateContractCommonFields(
  values: ContractCommonFormValues,
  t: UseTypedI18n['t'],
  firstOnly = false
): ContractCommonValidationError[] {
  const errors: ContractCommonValidationError[] = []

  if (values.contractName.trim() === '') {
    errors.push({
      field: 'contractName',
      code: ContractValidationErrorCode.REQUIRED,
      message: t(
        'routes.truePay.createContract.contractDetails.contractNameError'
      )
    })
    if (firstOnly) return errors
  }

  if (values.payer.trim() === '') {
    errors.push({
      field: 'payer',
      code: ContractValidationErrorCode.REQUIRED,
      message: t('routes.truePay.createContract.contractDetails.payerError')
    })
    if (firstOnly) return errors
  }

  if (values.organizationIds.length === 0) {
    errors.push({
      field: 'organization',
      code: ContractValidationErrorCode.REQUIRED,
      message: t(
        'routes.truePay.createContract.contractDetails.organizationError'
      )
    })
    if (firstOnly) return errors
  }

  if (values.effectiveDate === null) {
    errors.push({
      field: 'effectiveDate',
      code: ContractValidationErrorCode.REQUIRED,
      message: t(
        'routes.truePay.createContract.contractDetails.effectiveDateError'
      )
    })
    if (firstOnly) return errors
  }

  if (values.endDate === null) {
    errors.push({
      field: 'endDate',
      code: ContractValidationErrorCode.REQUIRED,
      message: t('routes.truePay.createContract.contractDetails.endDateError')
    })
    if (firstOnly) return errors
  }

  if (values.effectiveDate !== null && values.endDate !== null) {
    if (values.endDate.compare(values.effectiveDate) <= 0) {
      errors.push({
        field: 'endDate',
        code: ContractValidationErrorCode.INVALID_DATE_RANGE,
        message: t(
          'routes.truePay.createContract.contractDetails.endDateMustBeAfterEffectiveDateError'
        )
      })
      if (firstOnly) return errors
    }
  }

  return errors
}
