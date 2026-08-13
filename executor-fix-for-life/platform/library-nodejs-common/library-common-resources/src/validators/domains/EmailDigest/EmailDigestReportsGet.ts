import { z } from 'zod'
import { createOffsetPaginationListParamsSchema } from '../Common/entities/listParams'
import {
  extractFilterableFields,
  extractSortableFields
} from '../Common/entities/listParams/filter'
import {
  createListParamsFieldMapping,
  createListParamsSearchResultsOutputSchema
} from '../Common/entities/listParams/results'
import { EmailDigestReportsSchema } from './entities'

export const EmailDigestReportsFieldsMetadata = {
  id: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'id'
  },
  scheduler_id: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'schedulerId'
  },
  title: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'title'
  },
  image_path: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'imagePath'
  },
  delete_date: {
    type: 'date',
    filterable: true,
    sortable: true,
    columnId: 'deleteDate'
  },
  access_token: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'accessToken'
  },
  generated_at: {
    type: 'date',
    filterable: true,
    sortable: true,
    columnId: 'generatedAt'
  },
  image_size: {
    type: 'float',
    filterable: true,
    sortable: true,
    columnId: 'imageSize'
  },
  image_width: {
    type: 'float',
    filterable: true,
    sortable: true,
    columnId: 'imageWidth'
  },
  image_height: {
    type: 'float',
    filterable: true,
    sortable: true,
    columnId: 'imageHeight'
  },
  recipients_sent_to: {
    type: 'keyword',
    filterable: true,
    sortable: false, // Array field, sorting not supported
    columnId: 'recipientsSentTo'
  },
  email_sent_at: {
    type: 'date',
    filterable: true,
    sortable: true,
    columnId: 'emailSentAt'
  }
} as const

export const EmailDigestReportsFilterFieldsEnumSchema = z.enum(
  extractFilterableFields(EmailDigestReportsFieldsMetadata)
)
export const EmailDigestReportsSortFieldsEnumSchema = z.enum(
  extractSortableFields(EmailDigestReportsFieldsMetadata)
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
  [K in keyof typeof EmailDigestReportsFieldsMetadata]: (typeof EmailDigestReportsFieldsMetadata)[K] extends {
    sortable: true
  }
    ? (typeof EmailDigestReportsFieldsMetadata)[K]
    : never
}>

/**
 * Helper to extract filterable column IDs at compile time
 */
type FilterableColumnIds = ExtractColumnIds<{
  [K in keyof typeof EmailDigestReportsFieldsMetadata]: (typeof EmailDigestReportsFieldsMetadata)[K] extends {
    filterable: true
  }
    ? (typeof EmailDigestReportsFieldsMetadata)[K]
    : never
}>

/**
 * Helper to extract all column IDs at compile time
 */
type AllColumnIds = ExtractColumnIds<typeof EmailDigestReportsFieldsMetadata>

/**
 * Compile-time arrays of column IDs derived from metadata
 */
export const EmailDigestReportsAllColumnIds = [
  'id',
  'schedulerId',
  'title',
  'imagePath',
  'deleteDate',
  'accessToken',
  'generatedAt',
  'imageSize',
  'imageWidth',
  'imageHeight',
  'recipientsSentTo',
  'emailSentAt'
] as const satisfies readonly AllColumnIds[]

export const EmailDigestReportsSortableColumnIds = [
  'id',
  'schedulerId',
  'title',
  'imagePath',
  'deleteDate',
  'accessToken',
  'generatedAt',
  'imageSize',
  'imageWidth',
  'imageHeight',
  'emailSentAt'
] as const satisfies readonly SortableColumnIds[]

export const EmailDigestReportsFilterableColumnIds = [
  'id',
  'schedulerId',
  'title',
  'imagePath',
  'deleteDate',
  'accessToken',
  'generatedAt',
  'imageSize',
  'imageWidth',
  'imageHeight',
  'recipientsSentTo',
  'emailSentAt'
] as const satisfies readonly FilterableColumnIds[]

export const EmailDigestReportsGetListParamsSchema =
  createOffsetPaginationListParamsSchema({
    FilterFieldsEnumSchema: EmailDigestReportsFilterFieldsEnumSchema,
    SortFieldsEnumSchema: EmailDigestReportsSortFieldsEnumSchema,
    fieldsMetadata: EmailDigestReportsFieldsMetadata
  })

export const EmailDigestReportsGetResponseSchema =
  createListParamsSearchResultsOutputSchema({
    DataItemSchema: EmailDigestReportsSchema,
    FilterFieldsEnumSchema: EmailDigestReportsFilterFieldsEnumSchema,
    SortFieldsEnumSchema: EmailDigestReportsSortFieldsEnumSchema,
    fieldsMetadata: EmailDigestReportsFieldsMetadata
  })

/**
 * Pre-computed field mapping for EmailDigestReport fields.
 * Maps between columnId (used in UI) and field names (used in backend queries).
 * Computed once for the entire package for performance.
 */
export const EmailDigestReportsFieldMapping = createListParamsFieldMapping(
  EmailDigestReportsFieldsMetadata
)

/**
 * Type-safe mapping for EmailDigestReport fields.
 * Pre-computed bidirectional mapping between columnIds and field names for the entire package.
 */
export type EmailDigestReportsFieldMapping =
  typeof EmailDigestReportsFieldMapping
