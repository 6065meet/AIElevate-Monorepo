import { createOffsetPaginationListParamsSchema } from '../Common/entities/listParams'
import {
  buildEnumSchema,
  extractFilterableFields,
  extractSortableFields
} from '../Common/entities/listParams/filter'
import {
  createListParamsFieldMapping,
  createListParamsSearchResultsOutputSchema
} from '../Common/entities/listParams/results'
import { PayerSchema } from './entities/payers'
import {
  PayerAllColumnIds,
  PayerFilterableColumnIds,
  PayerSortableColumnIds
} from './PayersGet.generated'

export const PayerFieldsMetadata = {
  id: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'id'
  },
  payer_name: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    caseInsensitiveSort: true,
    columnId: 'name'
  },
  external_payer_id: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'externalPayerId'
  }
} as const

export const PayerFilterFieldsEnumSchema = buildEnumSchema(
  extractFilterableFields(PayerFieldsMetadata)
)

export const PayerSortFieldsEnumSchema = buildEnumSchema(
  extractSortableFields(PayerFieldsMetadata)
)

// Re-export generated column ID constants
export { PayerAllColumnIds, PayerFilterableColumnIds, PayerSortableColumnIds }

export const PayersGetListParamsSchema = createOffsetPaginationListParamsSchema(
  {
    FilterFieldsEnumSchema: PayerFilterFieldsEnumSchema,
    SortFieldsEnumSchema: PayerSortFieldsEnumSchema,
    fieldsMetadata: PayerFieldsMetadata
  }
)

export const PayersGetResponseSchema =
  createListParamsSearchResultsOutputSchema({
    DataItemSchema: PayerSchema,
    FilterFieldsEnumSchema: PayerFilterFieldsEnumSchema,
    SortFieldsEnumSchema: PayerSortFieldsEnumSchema,
    fieldsMetadata: PayerFieldsMetadata
  })

/**
 * Pre-computed field mapping for Payer fields.
 * Maps between columnId (used in UI) and field names (used in backend queries).
 */
export const PayerFieldMapping =
  createListParamsFieldMapping(PayerFieldsMetadata)

/**
 * Type-safe mapping for Payer fields.
 */
export type PayerFieldMapping = typeof PayerFieldMapping
