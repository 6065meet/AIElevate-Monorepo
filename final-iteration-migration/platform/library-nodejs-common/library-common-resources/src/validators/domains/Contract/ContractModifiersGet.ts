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
import { ContractModifierSchema } from './entities/modifiers'

export const ContractModifierFieldsMetadata = {
  contract_id: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'contractId'
  },
  id: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'id'
  },
  license_number: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'licenseNumber'
  },
  modifier_code: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'modifier'
  },
  modifier_description: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'modifierDescription'
  },
  payer_id: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'payer'
  },
  payer_modifier_description: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'description'
  },
  plan_type: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'plan'
  }
} as const

export const ContractModifierFilterFieldsEnumSchema = z.enum(
  extractFilterableFields(ContractModifierFieldsMetadata)
)
export const ContractModifierSortFieldsEnumSchema = z.enum(
  extractSortableFields(ContractModifierFieldsMetadata)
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
  [K in keyof typeof ContractModifierFieldsMetadata]: (typeof ContractModifierFieldsMetadata)[K] extends {
    sortable: true
  }
    ? (typeof ContractModifierFieldsMetadata)[K]
    : never
}>

/**
 * Helper to extract filterable column IDs at compile time
 */
type FilterableColumnIds = ExtractColumnIds<{
  [K in keyof typeof ContractModifierFieldsMetadata]: (typeof ContractModifierFieldsMetadata)[K] extends {
    filterable: true
  }
    ? (typeof ContractModifierFieldsMetadata)[K]
    : never
}>

/**
 * Helper to extract all column IDs at compile time
 */
type AllColumnIds = ExtractColumnIds<typeof ContractModifierFieldsMetadata>

/**
 * Compile-time arrays of column IDs derived from metadata
 */
export const ContractModifierAllColumnIds = [
  'id',
  'modifier',
  'modifierDescription',
  'licenseNumber',
  'payer',
  'plan',
  'description',
  'contractId'
] as const satisfies readonly AllColumnIds[]

export const ContractModifierSortableColumnIds = [
  'id',
  'modifier',
  'modifierDescription',
  'licenseNumber',
  'payer',
  'plan',
  'description',
  'contractId'
] as const satisfies readonly SortableColumnIds[]

export const ContractModifierFilterableColumnIds = [
  'id',
  'modifier',
  'modifierDescription',
  'licenseNumber',
  'payer',
  'plan',
  'description',
  'contractId'
] as const satisfies readonly FilterableColumnIds[]

export const ContractModifiersGetListParamsSchema =
  createOffsetPaginationListParamsSchema({
    FilterFieldsEnumSchema: ContractModifierFilterFieldsEnumSchema,
    SortFieldsEnumSchema: ContractModifierSortFieldsEnumSchema,
    fieldsMetadata: ContractModifierFieldsMetadata
  })

export const ContractModifiersGetParamsSchema = z.object({
  contractId: z.string().describe('The unique identifier of the contract')
})

export const ContractModifiersGetResponseSchema =
  createListParamsSearchResultsOutputSchema({
    DataItemSchema: ContractModifierSchema,
    FilterFieldsEnumSchema: ContractModifierFilterFieldsEnumSchema,
    SortFieldsEnumSchema: ContractModifierSortFieldsEnumSchema,
    fieldsMetadata: ContractModifierFieldsMetadata
  })

/**
 * Pre-computed field mapping for ContractModifier fields.
 * Maps between columnId (used in UI) and field names (used in backend queries).
 */
export const ContractModifierFieldMapping = createListParamsFieldMapping(
  ContractModifierFieldsMetadata
)

/**
 * Type-safe mapping for ContractModifier fields.
 */
export type ContractModifierFieldMapping = typeof ContractModifierFieldMapping

/**
 * Enum schema for fields that support distinct value queries
 * These are string fields where we want to fetch unique values for filtering
 */
export const ContractModifierDistinctFieldEnumSchema = z.enum([
  'modifier_code',
  'license_number',
  'payer_modifier_description'
])

/**
 * Query params schema for getting distinct field values from contract modifiers
 * @example
 * GET /contracts/:contractId/modifiers/distinct-values?field=modifier_code&search=50&size=100
 * GET /contracts/:contractId/modifiers/distinct-values?field=license_number&search=NPI
 */
export const ContractModifiersDistinctFieldValuesParamsSchema =
  createDistinctFieldValuesParamsSchema(ContractModifierDistinctFieldEnumSchema)
