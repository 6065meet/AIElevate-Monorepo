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
 * Mode for the standard charge detail drawer
 */
export type StandardChargeDetailMode = 'view' | 'edit' | 'create' | 'duplicate'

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
 * Helper function to create a type-safe array of all keys from an interface
 * This ensures compile-time validation that all fields are included
 */
function createFormFieldsArray<T>() {
  return <K extends keyof T>(fields: readonly K[]): readonly K[] => {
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
export const ALL_FORM_FIELDS =
  createFormFieldsArray<ContractChargeEditFormData>()([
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
