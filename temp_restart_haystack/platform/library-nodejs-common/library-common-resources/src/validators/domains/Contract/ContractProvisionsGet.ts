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
    caseInsensitiveSort: true,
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
    columnId: 'payerId'
  },
  plan_type: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'plan'
  }
} as const

export const ContractProvisionFilterFieldsEnumSchema = buildEnumSchema(
  extractFilterableFields(ContractProvisionFieldsMetadata)
)
export const ContractProvisionSortFieldsEnumSchema = buildEnumSchema(
  extractSortableFields(ContractProvisionFieldsMetadata)
)

// Re-export generated column ID constants
export {
  ContractProvisionAllColumnIds,
  ContractProvisionFilterableColumnIds,
  ContractProvisionSortableColumnIds
} from './ContractProvisionsGet.generated'

/**
 * Enum schema for distinct field values that can be fetched for contract provisions.
 * Only includes fields that should have distinct value endpoints.
 */
export const ContractProvisionDistinctFieldEnumSchema = buildEnumSchema(
  extractDistinctableFields(ContractProvisionFieldsMetadata)
)

export const ContractProvisionsGetListParamsSchema =
  createOffsetPaginationListParamsSchema({
    FilterFieldsEnumSchema: ContractProvisionFilterFieldsEnumSchema,
    SortFieldsEnumSchema: ContractProvisionSortFieldsEnumSchema,
    DistinctFieldsEnumSchema: ContractProvisionDistinctFieldEnumSchema,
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
