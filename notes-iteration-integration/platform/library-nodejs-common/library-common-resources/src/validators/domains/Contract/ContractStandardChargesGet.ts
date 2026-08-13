import { z } from 'zod'
import { createDistinctFieldValuesParamsSchema } from '../Common/entities/distinctFieldValues'
import { createOffsetPaginationListParamsSchema } from '../Common/entities/listParams'
import {
  extractFilterableFields,
  extractSortableFields
} from '../Common/entities/listParams/filter'
import {
  createListParamsFieldMapping,
  createListParamsSearchResultsOutputSchema
} from '../Common/entities/listParams/results'
import { ContractStandardChargeSchema } from './entities/standardCharges'

export const ContractStandardChargeFieldsMetadata = {
  additional_generic_notes: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'additionalGenericNotes'
  },
  additional_payer_notes: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'additionalPayerNotes'
  },
  code: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'code'
  },
  code_type: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'codeType'
  },
  contract_id: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'contractId'
  },
  description: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'description'
  },
  discounted_cash: {
    type: 'float',
    filterable: true,
    sortable: true,
    columnId: 'discountedCash'
  },
  drug_type_of_measurement: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'drugTypeOfMeasurement'
  },
  drug_unit_of_measurement: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'drugUnitOfMeasurement'
  },
  estimated_amount: {
    type: 'float',
    filterable: true,
    sortable: true,
    columnId: 'estimatedAmount'
  },
  gross_charge: {
    type: 'float',
    filterable: true,
    sortable: true,
    columnId: 'grossCharge'
  },
  id: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'id'
  },
  maximum_charge: {
    type: 'float',
    filterable: true,
    sortable: true,
    columnId: 'maximumCharge'
  },
  methodology: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'methodology'
  },
  minimum_charge: {
    type: 'float',
    filterable: true,
    sortable: true,
    columnId: 'minimumCharge'
  },
  modifiers: {
    type: 'keyword',
    filterable: true,
    sortable: true, // FIXME: sorting is not working
    columnId: 'modifiers'
  },
  payer_id: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'payerId'
  },
  plan_type: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'plan'
  },
  setting: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'setting'
  },
  standard_charge_algorithm: {
    type: 'keyword',
    filterable: true,
    sortable: true, // FIXME: sorting is not working
    columnId: 'standardChargeAlgorithm'
  },
  standard_charge_dollar: {
    type: 'float',
    filterable: true,
    sortable: true,
    columnId: 'contractedRate'
  },
  standard_charge_percentage: {
    type: 'float',
    filterable: true,
    sortable: true,
    columnId: 'standardChargePercentage'
  }
} as const

export const ContractStandardChargeFilterFieldsEnumSchema = z.enum(
  extractFilterableFields(ContractStandardChargeFieldsMetadata)
)
export const ContractStandardChargeSortFieldsEnumSchema = z.enum(
  extractSortableFields(ContractStandardChargeFieldsMetadata)
)

/**
 * Helper type to extract columnId values from metadata entries
 */
type ExtractColumnIds<T extends Record<string, any>> = {
  [K in keyof T]: T[K] extends { columnId: infer C } ? C : never
}[keyof T]

/**
 * Helper to extract sortable column IDs at compile time
 */
type SortableColumnIds = ExtractColumnIds<{
  [K in keyof typeof ContractStandardChargeFieldsMetadata]: (typeof ContractStandardChargeFieldsMetadata)[K] extends {
    sortable: true
  }
    ? (typeof ContractStandardChargeFieldsMetadata)[K]
    : never
}>

/**
 * Helper to extract filterable column IDs at compile time
 */
type FilterableColumnIds = ExtractColumnIds<{
  [K in keyof typeof ContractStandardChargeFieldsMetadata]: (typeof ContractStandardChargeFieldsMetadata)[K] extends {
    filterable: true
  }
    ? (typeof ContractStandardChargeFieldsMetadata)[K]
    : never
}>

/**
 * Helper to extract all column IDs at compile time
 */
type AllColumnIds = ExtractColumnIds<
  typeof ContractStandardChargeFieldsMetadata
>

/**
 * Compile-time arrays of column IDs derived from metadata
 */
export const ContractStandardChargeAllColumnIds = [
  'id',
  'methodology',
  'codeType',
  'code',
  'contractedRate',
  'estimatedAmount',
  'plan',
  'description',
  'payerId',
  'grossCharge',
  'discountedCash',
  'minimumCharge',
  'maximumCharge',
  'contractId',
  'setting',
  'standardChargePercentage',
  'standardChargeAlgorithm',
  'drugUnitOfMeasurement',
  'drugTypeOfMeasurement',
  'additionalGenericNotes',
  'additionalPayerNotes',
  'modifiers'
] as const satisfies readonly AllColumnIds[]

export const ContractStandardChargeSortableColumnIds = [
  'id',
  'methodology',
  'codeType',
  'code',
  'contractedRate',
  'estimatedAmount',
  'plan',
  'description',
  'payerId',
  'grossCharge',
  'discountedCash',
  'minimumCharge',
  'maximumCharge',
  'contractId',
  'setting',
  'standardChargePercentage',
  'standardChargeAlgorithm',
  'drugUnitOfMeasurement',
  'drugTypeOfMeasurement',
  'additionalGenericNotes',
  'additionalPayerNotes',
  'modifiers'
] as const satisfies readonly SortableColumnIds[]

export const ContractStandardChargeFilterableColumnIds = [
  'id',
  'methodology',
  'codeType',
  'code',
  'contractedRate',
  'estimatedAmount',
  'plan',
  'description',
  'payerId',
  'grossCharge',
  'discountedCash',
  'minimumCharge',
  'maximumCharge',
  'contractId',
  'setting',
  'standardChargePercentage',
  'standardChargeAlgorithm',
  'drugUnitOfMeasurement',
  'drugTypeOfMeasurement',
  'additionalGenericNotes',
  'additionalPayerNotes',
  'modifiers'
] as const satisfies readonly FilterableColumnIds[]

export const ContractStandardChargesGetListParamsSchema =
  createOffsetPaginationListParamsSchema({
    FilterFieldsEnumSchema: ContractStandardChargeFilterFieldsEnumSchema,
    SortFieldsEnumSchema: ContractStandardChargeSortFieldsEnumSchema,
    fieldsMetadata: ContractStandardChargeFieldsMetadata
  })

export const ContractStandardChargesGetParamsSchema = z.object({
  contractId: z.string().describe('The unique identifier of the contract')
})

export const ContractStandardChargesGetResponseSchema =
  createListParamsSearchResultsOutputSchema({
    DataItemSchema: ContractStandardChargeSchema,
    FilterFieldsEnumSchema: ContractStandardChargeFilterFieldsEnumSchema,
    SortFieldsEnumSchema: ContractStandardChargeSortFieldsEnumSchema,
    fieldsMetadata: ContractStandardChargeFieldsMetadata
  })

/**
 * Pre-computed field mapping for ContractStandardCharge fields.
 * Maps between columnId (used in UI) and field names (used in backend queries).
 * Computed once for the entire package for performance.
 */
export const ContractChargeFieldMapping = createListParamsFieldMapping(
  ContractStandardChargeFieldsMetadata
)

/**
 * Type-safe mapping for ContractStandardCharge fields.
 * Pre-computed bidirectional mapping between columnIds and field names for the entire package.
 */
export type ContractChargeFieldMapping = typeof ContractChargeFieldMapping

/**
 * Enum schema for fields that support distinct value queries
 * These are string fields where we want to fetch unique values for filtering
 */
export const ContractStandardChargeDistinctFieldEnumSchema = z.enum([
  'code',
  'modifiers',
  'drug_unit_of_measurement',
  'standard_charge_algorithm'
])

/**
 * Query params schema for getting distinct field values from contract standard charges
 * @example
 * GET /contracts/:contractId/charges/distinct-values?field=modifiers&search=50&size=100
 * GET /contracts/charges/distinct-values?field=drug_unit_of_measurement&search=mil
 */
export const ContractStandardChargesDistinctFieldValuesParamsSchema =
  createDistinctFieldValuesParamsSchema(
    ContractStandardChargeDistinctFieldEnumSchema
  )
