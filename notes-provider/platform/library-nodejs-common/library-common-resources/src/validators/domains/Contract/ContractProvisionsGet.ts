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
import { ContractProvisionSchema } from './entities/provisions'

export const ContractProvisionFieldsMetadata = {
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
  id: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'id'
  },
  payer_id: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'payer'
  },
  plan_type: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'plan'
  }
} as const

export const ContractProvisionFilterFieldsEnumSchema = z.enum(
  extractFilterableFields(ContractProvisionFieldsMetadata)
)
export const ContractProvisionSortFieldsEnumSchema = z.enum(
  extractSortableFields(ContractProvisionFieldsMetadata)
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
  [K in keyof typeof ContractProvisionFieldsMetadata]: (typeof ContractProvisionFieldsMetadata)[K] extends {
    sortable: true
  }
    ? (typeof ContractProvisionFieldsMetadata)[K]
    : never
}>

/**
 * Helper to extract filterable column IDs at compile time
 */
type FilterableColumnIds = ExtractColumnIds<{
  [K in keyof typeof ContractProvisionFieldsMetadata]: (typeof ContractProvisionFieldsMetadata)[K] extends {
    filterable: true
  }
    ? (typeof ContractProvisionFieldsMetadata)[K]
    : never
}>

/**
 * Helper to extract all column IDs at compile time
 */
type AllColumnIds = ExtractColumnIds<typeof ContractProvisionFieldsMetadata>

/**
 * Compile-time arrays of column IDs derived from metadata
 */
export const ContractProvisionAllColumnIds = [
  'id',
  'payer',
  'plan',
  'description',
  'contractId'
] as const satisfies readonly AllColumnIds[]

export const ContractProvisionSortableColumnIds = [
  'id',
  'payer',
  'plan',
  'description',
  'contractId'
] as const satisfies readonly SortableColumnIds[]

export const ContractProvisionFilterableColumnIds = [
  'id',
  'payer',
  'plan',
  'description',
  'contractId'
] as const satisfies readonly FilterableColumnIds[]

export const ContractProvisionsGetListParamsSchema =
  createOffsetPaginationListParamsSchema({
    FilterFieldsEnumSchema: ContractProvisionFilterFieldsEnumSchema,
    SortFieldsEnumSchema: ContractProvisionSortFieldsEnumSchema,
    fieldsMetadata: ContractProvisionFieldsMetadata
  })

export const ContractProvisionsGetParamsSchema = z.object({
  contractId: z.string().describe('The unique identifier of the contract')
})

export const ContractProvisionsGetResponseSchema =
  createListParamsSearchResultsOutputSchema({
    DataItemSchema: ContractProvisionSchema,
    FilterFieldsEnumSchema: ContractProvisionFilterFieldsEnumSchema,
    SortFieldsEnumSchema: ContractProvisionSortFieldsEnumSchema,
    fieldsMetadata: ContractProvisionFieldsMetadata
  })

/**
 * Pre-computed field mapping for ContractProvision fields.
 * Maps between columnId (used in UI) and field names (used in backend queries).
 */
export const ContractProvisionFieldMapping = createListParamsFieldMapping(
  ContractProvisionFieldsMetadata
)

/**
 * Type-safe mapping for ContractProvision fields.
 */
export type ContractProvisionFieldMapping = typeof ContractProvisionFieldMapping

/**
 * Enum schema for distinct field values that can be fetched for contract provisions.
 * Only includes fields that should have distinct value endpoints.
 */
export const ContractProvisionDistinctFieldEnumSchema = z.enum(['description'])

/**
 * Schema for query parameters when fetching distinct values for contract provision fields.
 * Used to validate requests to the distinct values endpoint.
 */
export const ContractProvisionsDistinctFieldValuesParamsSchema =
  createDistinctFieldValuesParamsSchema(
    ContractProvisionDistinctFieldEnumSchema
  )
