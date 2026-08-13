import type { z } from 'zod'
import { Schemas } from '@/library-common-resources/schemas'
import type { I18nHelpers } from '@/src/libs/i18n/i18nHelpers'
import type {
  ContractChargeEditFormData,
  FormFieldValidation
} from './StandardChargeDetailStore.types'

const TRANS_BASE =
  'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.messages' as const
const NUMERIC_VALIDATION_FIELD_LABEL = 'Value'
const POSITIVE_NUMERIC_REFERENCE_SCHEMA_FIELD =
  'standard_charge_dollar' as const

type NumericTooSmallIssue = z.core.$ZodIssue & {
  code: 'too_small'
  origin: 'number'
  minimum: number
  inclusive: boolean
}

type NumericTooBigIssue = z.core.$ZodIssue & {
  code: 'too_big'
  origin: 'number'
  maximum: number
  inclusive: boolean
}

interface NativeNumberConstraintMessageOptions {
  value: number
  minimum?: number
  maximum?: number
  step?: number
}

const GENERIC_BROWSER_CONSTRAINT_MESSAGE = 'Constraints not satisfied'

export const STANDARD_CHARGE_NUMERIC_STEP = 0.01 as const
export const STANDARD_CHARGE_NUMERIC_MINIMUM = getNumericSchemaMinimum(
  Schemas.validators.contractStandardCharge.shape[
    POSITIVE_NUMERIC_REFERENCE_SCHEMA_FIELD
  ]
)

const REQUIRED_FIELDS: readonly (keyof ContractChargeEditFormData)[] = [
  'codeType',
  'code',
  'description',
  'payerId',
  'plan',
  'methodology',
  'setting'
]

const POSITIVE_NUMERIC_FIELDS = [
  {
    formField: 'contractedRate',
    schemaField: 'standard_charge_dollar'
  },
  {
    formField: 'minimumCharge',
    schemaField: 'minimum_charge'
  },
  {
    formField: 'maximumCharge',
    schemaField: 'maximum_charge'
  },
  {
    formField: 'estimatedAmount',
    schemaField: 'estimated_amount'
  },
  {
    formField: 'discountedCash',
    schemaField: 'discounted_cash'
  },
  {
    formField: 'grossCharge',
    schemaField: 'gross_charge'
  },
  {
    formField: 'standardChargePercentage',
    schemaField: 'standard_charge_percentage'
  }
] as const

/**
 * Validates standard charge form fields using the same schema constraints used by API payload validators.
 */
export function validateStandardChargeFormData(
  formData: ContractChargeEditFormData,
  i18nHelpers: I18nHelpers
): FormFieldValidation {
  const fieldValidation: FormFieldValidation = {}

  for (const field of REQUIRED_FIELDS) {
    const value = formData[field]
    const isEmpty = !value || String(value).trim() === ''

    if (isEmpty) {
      fieldValidation[field] = {
        isInvalid: true,
        errorMessage: i18nHelpers.t(`${TRANS_BASE}.fieldRequired`)
      }
    }
  }

  for (const { formField, schemaField } of POSITIVE_NUMERIC_FIELDS) {
    const rawValue = formData[formField].trim()

    if (!rawValue) {
      continue
    }

    const parsedValue = Number(rawValue)

    if (!Number.isFinite(parsedValue)) {
      fieldValidation[formField] = {
        isInvalid: true,
        errorMessage: i18nHelpers.t(`${TRANS_BASE}.numericInvalidNumber`)
      }
      continue
    }

    const schema = Schemas.validators.contractStandardCharge.shape[schemaField]
    const schemaResult = schema.safeParse(parsedValue)
    if (!schemaResult.success) {
      fieldValidation[formField] = {
        isInvalid: true,
        errorMessage: getNumericValidationErrorMessage(
          schemaResult.error.issues[0],
          parsedValue,
          i18nHelpers
        )
      }
    }
  }

  return fieldValidation
}

function getNumericValidationErrorMessage(
  issue: z.core.$ZodIssue | undefined,
  parsedValue: number,
  i18nHelpers: I18nHelpers
): string {
  if (!issue) {
    return buildDefaultNumericMinimumMessage(
      STANDARD_CHARGE_NUMERIC_MINIMUM,
      i18nHelpers
    )
  }

  return (
    buildNumericMessageFromIssue(issue, parsedValue, i18nHelpers) ||
    i18nHelpers.t('validation.common.invalid_value', {
      field: NUMERIC_VALIDATION_FIELD_LABEL
    })
  )
}

function buildNumericMessageFromIssue(
  issue: z.core.$ZodIssue,
  parsedValue: number,
  i18nHelpers: I18nHelpers
): string | null {
  if (isNumericTooSmallIssue(issue)) {
    const minimum = issue.inclusive
      ? issue.minimum
      : issue.minimum + STANDARD_CHARGE_NUMERIC_STEP

    const nativeMessage = getNativeNumberConstraintMessage({
      value: parsedValue,
      minimum,
      step: STANDARD_CHARGE_NUMERIC_STEP
    })

    if (nativeMessage) {
      return nativeMessage
    }

    return buildDefaultNumericMinimumMessage(minimum, i18nHelpers)
  }

  if (isNumericTooBigIssue(issue)) {
    const maximum = issue.inclusive
      ? issue.maximum
      : issue.maximum - STANDARD_CHARGE_NUMERIC_STEP

    const nativeMessage = getNativeNumberConstraintMessage({
      value: parsedValue,
      maximum,
      step: STANDARD_CHARGE_NUMERIC_STEP
    })

    if (nativeMessage) {
      return nativeMessage
    }

    return i18nHelpers.t('validation.common.number.too_big', {
      field: NUMERIC_VALIDATION_FIELD_LABEL,
      count: maximum
    })
  }

  return null
}

function buildDefaultNumericMinimumMessage(
  minimum: number,
  i18nHelpers: I18nHelpers
): string {
  return i18nHelpers.t('validation.value.too_small', { count: minimum })
}

function getNumericSchemaMinimum(schema: z.ZodTypeAny): number {
  for (const probeValue of [0, -1]) {
    const schemaResult = schema.safeParse(probeValue)
    if (!schemaResult.success) {
      const numericTooSmallIssue = schemaResult.error.issues.find(
        isNumericTooSmallIssue
      )

      if (numericTooSmallIssue) {
        return numericTooSmallIssue.inclusive
          ? numericTooSmallIssue.minimum
          : numericTooSmallIssue.minimum + STANDARD_CHARGE_NUMERIC_STEP
      }
    }
  }

  return STANDARD_CHARGE_NUMERIC_STEP
}

function isNumericTooSmallIssue(
  issue: z.core.$ZodIssue
): issue is NumericTooSmallIssue {
  return (
    issue.code === 'too_small' &&
    issue.origin === 'number' &&
    'minimum' in issue &&
    typeof issue.minimum === 'number' &&
    'inclusive' in issue &&
    typeof issue.inclusive === 'boolean'
  )
}

function isNumericTooBigIssue(
  issue: z.core.$ZodIssue
): issue is NumericTooBigIssue {
  return (
    issue.code === 'too_big' &&
    issue.origin === 'number' &&
    'maximum' in issue &&
    typeof issue.maximum === 'number' &&
    'inclusive' in issue &&
    typeof issue.inclusive === 'boolean'
  )
}

function getNativeNumberConstraintMessage({
  value,
  minimum,
  maximum,
  step
}: NativeNumberConstraintMessageOptions): string | null {
  if (typeof document === 'undefined') {
    return null
  }

  const input = document.createElement('input')
  input.type = 'number'

  if (typeof minimum === 'number') {
    input.min = String(minimum)
  }

  if (typeof maximum === 'number') {
    input.max = String(maximum)
  }

  if (typeof step === 'number') {
    input.step = String(step)
  }

  input.value = String(value)

  if (input.checkValidity()) {
    return null
  }

  const validationMessage = input.validationMessage?.trim()

  // jsdom often returns this generic placeholder instead of browser-native copy.
  if (
    !validationMessage ||
    validationMessage === GENERIC_BROWSER_CONSTRAINT_MESSAGE
  ) {
    return null
  }

  return validationMessage
}
