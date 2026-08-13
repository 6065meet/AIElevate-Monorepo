import {
  createListParamsFieldMapping,
  createOffsetPaginationListParamsSchema
} from '../Common/entities/listParams'
import {
  buildEnumSchema,
  extractDistinctableFields,
  extractFilterableFields,
  extractSortableFields
} from '../Common/entities/listParams/filter'
import { createListParamsSearchResultsOutputSchema } from '../Common/entities/listParams/results'
import { ConnectionGetResponseSchema } from './ConnectionGet'

export const ConnectionFieldsMetadata = {
  name: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'name'
  },
  type: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'type'
  },
  frequency: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'frequency'
  },
  created_at: {
    type: 'date',
    filterable: false,
    sortable: true,
    columnId: 'createdAt'
  },
  updated_at: {
    type: 'date',
    filterable: false,
    sortable: true,
    columnId: 'updatedAt'
  },
  last_processed_at: {
    type: 'date',
    filterable: false,
    sortable: true,
    columnId: 'lastProcessedAt'
  }
} as const

export const ConnectionFieldMapping = createListParamsFieldMapping(
  ConnectionFieldsMetadata
)

const ConnectionFilterFieldsEnumSchemaInternal = buildEnumSchema(
  extractFilterableFields(ConnectionFieldsMetadata)
)

if (!ConnectionFilterFieldsEnumSchemaInternal) {
  throw new Error('ConnectionFilterFieldsEnumSchema could not be created')
}

export const ConnectionFilterFieldsEnumSchema =
  ConnectionFilterFieldsEnumSchemaInternal

const ConnectionSortFieldValues = extractSortableFields(
  ConnectionFieldsMetadata
)
const ConnectionSortFieldsEnumSchemaInternal = buildEnumSchema(
  ConnectionSortFieldValues
)

if (!ConnectionSortFieldsEnumSchemaInternal) {
  throw new Error('ConnectionSortFieldsEnumSchema could not be created')
}

export const ConnectionSortFieldsEnumSchema =
  ConnectionSortFieldsEnumSchemaInternal

const ConnectionDistinctFieldValues = extractDistinctableFields(
  ConnectionFieldsMetadata
)

const ConnectionDistinctFieldsEnumSchemaInternal = buildEnumSchema(
  ConnectionDistinctFieldValues
)

if (!ConnectionDistinctFieldsEnumSchemaInternal) {
  throw new Error('ConnectionDistinctFieldsEnumSchema could not be created')
}

export const ConnectionDistinctFieldsEnumSchema =
  ConnectionDistinctFieldsEnumSchemaInternal

const ConnectionResponseSortFieldValues = Array.from(
  new Set([...ConnectionSortFieldValues, ...ConnectionDistinctFieldValues])
)

const ConnectionResponseSortFieldsEnumSchemaInternal = buildEnumSchema(
  ConnectionResponseSortFieldValues
)

if (!ConnectionResponseSortFieldsEnumSchemaInternal) {
  throw new Error('ConnectionResponseSortFieldsEnumSchema could not be created')
}

const ConnectionResponseSortFieldsEnumSchema =
  ConnectionResponseSortFieldsEnumSchemaInternal

export const ConnectionGetListParamsSchema =
  createOffsetPaginationListParamsSchema({
    FilterFieldsEnumSchema: ConnectionFilterFieldsEnumSchema,
    SortFieldsEnumSchema: ConnectionSortFieldsEnumSchema,
    DistinctFieldsEnumSchema: ConnectionDistinctFieldsEnumSchema,
    fieldsMetadata: ConnectionFieldsMetadata
  })

export const ConnectionGetListParamsDataSchema = ConnectionGetResponseSchema

export const ConnectionGetListParamsResponseSchema =
  createListParamsSearchResultsOutputSchema({
    DataItemSchema: ConnectionGetListParamsDataSchema,
    FilterFieldsEnumSchema: ConnectionFilterFieldsEnumSchema,
    SortFieldsEnumSchema: ConnectionResponseSortFieldsEnumSchema,
    fieldsMetadata: ConnectionFieldsMetadata
  })
