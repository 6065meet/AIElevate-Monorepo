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
    caseInsensitiveSort: true,
    columnId: 'licenseNumber'
  },
  modifier_code: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    caseInsensitiveSort: true,
    columnId: 'modifierCode'
  },
  modifier_description: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    caseInsensitiveSort: true,
    columnId: 'modifierDescription'
  },
  payer_id: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'payerId'
  },
  payer_modifier_description: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    caseInsensitiveSort: true,
    columnId: 'payerModifierDescription'
  },
  plan_type: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'planType'
  }
} as const

export const ContractModifierFilterFieldsEnumSchema = z.enum(
  extractFilterableFields(ContractModifierFieldsMetadata)
)
export const ContractModifierSortFieldsEnumSchema = z.enum(
  extractSortableFields(ContractModifierFieldsMetadata)
)

// Re-export generated column ID constants
export {
  ContractModifierAllColumnIds,
  ContractModifierFilterableColumnIds,
  ContractModifierSortableColumnIds
} from './ContractModifiersGet.generated'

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
  'modifier_description',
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
