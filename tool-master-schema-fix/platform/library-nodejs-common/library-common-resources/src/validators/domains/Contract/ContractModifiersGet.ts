import { z } from 'zod'
import { createOffsetPaginationListParamsSchema } from '../Common/entities/listParams'
import {
  buildEnumSchema,
  extractDistinctableFields,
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

export const ContractModifierFilterFieldsEnumSchema = buildEnumSchema(
  extractFilterableFields(ContractModifierFieldsMetadata)
)
export const ContractModifierSortFieldsEnumSchema = buildEnumSchema(
  extractSortableFields(ContractModifierFieldsMetadata)
)

// Re-export generated column ID constants
export {
  ContractModifierAllColumnIds,
  ContractModifierFilterableColumnIds,
  ContractModifierSortableColumnIds
} from './ContractModifiersGet.generated'

/**
 * Enum schema for fields that support distinct value queries
 * These are string fields where we want to fetch unique values for filtering
 */
export const ContractModifierDistinctFieldEnumSchema = buildEnumSchema(
  extractDistinctableFields(ContractModifierFieldsMetadata)
)

export const ContractModifiersGetListParamsSchema =
  createOffsetPaginationListParamsSchema({
    FilterFieldsEnumSchema: ContractModifierFilterFieldsEnumSchema,
    SortFieldsEnumSchema: ContractModifierSortFieldsEnumSchema,
    DistinctFieldsEnumSchema: ContractModifierDistinctFieldEnumSchema,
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
