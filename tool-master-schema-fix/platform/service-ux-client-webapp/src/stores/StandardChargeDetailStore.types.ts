import type {
  ContractChargeFormFieldOptions,
  FormFieldOption
} from '@/src/components/routes/TruePayRoute/shared/formOptions'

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
  standardChargePercentage: string
  drugUnitOfMeasurement: string
  drugTypeOfMeasurement: string
  additionalGenericNotes: string
  additionalPayerNotes: string
  modifiers: string
  payerName: string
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
 * Mode for the standard charge detail drawer
 */
export type StandardChargeDetailMode = 'view' | 'edit' | 'create' | 'duplicate'

/**
 * Valid values for the returnTo navigation hint
 */
export type ReturnToTab = 'summary' | 'top-claims'

// Re-export for convenience
export type { ContractChargeFormFieldOptions, FormFieldOption }

/**
 * Options for StandardChargeDetailStore initialization
 */
export interface StandardChargeDetailStoreOptions {
  mode: StandardChargeDetailMode
  contractId?: string | null
  standardChargeId?: string
  payerId?: string
}

/**
 * Helper function to create a type-safe array of all keys from an interface.
 * This ensures compile-time validation that all fields are included: if any
 * key of T is missing from the array, the phantom rest parameter resolves to a
 * required tuple naming the missing fields, producing a compile error.
 */
function createFormFieldsArray<T>() {
  return <K extends keyof T>(
    fields: readonly K[],
    ..._missingFields: keyof T extends K ? [] : [missing: Exclude<keyof T, K>]
  ): readonly K[] => fields
}

/**
 * All fields in the ContractChargeEditFormData interface
 * Used for iterating over form fields without Object.keys()
 * TypeScript will error if any field is missing or misspelled
 */
export const ALL_FORM_FIELDS =
  createFormFieldsArray<ContractChargeEditFormData>()([
    'codeType',
    'code',
    'payerId',
    'payerName',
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
    'standardChargePercentage',
    'drugUnitOfMeasurement',
    'drugTypeOfMeasurement',
    'additionalGenericNotes',
    'additionalPayerNotes',
    'modifiers'
  ] as const)

/**
 * Builds an empty form data object, exhaustively typed so a missing field is a
 * compile error, with optional field overrides applied on top.
 */
export function emptyFormData(
  overrides?: Partial<ContractChargeEditFormData>
): ContractChargeEditFormData {
  const base: ContractChargeEditFormData = {
    codeType: '',
    code: '',
    payerId: '',
    payerName: '',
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
    standardChargePercentage: '',
    drugUnitOfMeasurement: '',
    drugTypeOfMeasurement: '',
    additionalGenericNotes: '',
    additionalPayerNotes: '',
    modifiers: ''
  }

  return { ...base, ...overrides }
}
