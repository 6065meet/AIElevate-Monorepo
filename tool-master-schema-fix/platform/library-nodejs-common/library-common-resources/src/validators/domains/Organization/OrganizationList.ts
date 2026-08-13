import {
  createListParamsFieldMapping,
  createOffsetPaginationListParamsSchema
} from '../Common/entities/listParams'
import {
  buildEnumSchema,
  extractFilterableFields,
  extractSortableFields
} from '../Common/entities/listParams/filter'
import { createListParamsSearchResultsOutputSchema } from '../Common/entities/listParams/results'
import { OrganizationSummaryGetResponseSchema } from './OrganizationGet'

export const OrganizationFieldsMetadata = {
  name: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'organization'
  },
  ehr_vendor_id: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'ehrSystem'
  },
  updated_at: {
    type: 'date',
    filterable: false,
    sortable: true,
    columnId: 'updatedAt'
  },
  administrators: {
    type: 'keyword',
    filterable: false,
    sortable: true,
    columnId: 'admins'
  },
  frequency: {
    type: 'keyword',
    filterable: false,
    sortable: true,
    columnId: 'frequency'
  },
  last_processed_at: {
    type: 'date',
    filterable: false,
    sortable: true,
    columnId: 'lastProcessedAt'
  },
  database: {
    type: 'keyword',
    filterable: false,
    sortable: true,
    columnId: 'database'
  },
  description: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'description'
  },
  status: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'status'
  }
} as const

export const OrganizationFieldMapping = createListParamsFieldMapping(
  OrganizationFieldsMetadata
)

export const OrganizationFilterFieldsEnumSchema = buildEnumSchema(
  extractFilterableFields(OrganizationFieldsMetadata)
)

export const OrganizationSortFieldsEnumSchema = buildEnumSchema(
  extractSortableFields(OrganizationFieldsMetadata)
)

export const OrganizationsGetListParamsSchema =
  createOffsetPaginationListParamsSchema({
    FilterFieldsEnumSchema: OrganizationFilterFieldsEnumSchema,
    SortFieldsEnumSchema: OrganizationSortFieldsEnumSchema,
    fieldsMetadata: OrganizationFieldsMetadata
  })

export const OrganizationsGetListResponseSchema =
  createListParamsSearchResultsOutputSchema({
    DataItemSchema: OrganizationSummaryGetResponseSchema,
    FilterFieldsEnumSchema: OrganizationFilterFieldsEnumSchema,
    SortFieldsEnumSchema: OrganizationSortFieldsEnumSchema,
    fieldsMetadata: OrganizationFieldsMetadata
  })

export const OrganizationsAllQuerySchema = OrganizationsGetListParamsSchema

export const OrganizationsAllResponseSchema = OrganizationsGetListResponseSchema
