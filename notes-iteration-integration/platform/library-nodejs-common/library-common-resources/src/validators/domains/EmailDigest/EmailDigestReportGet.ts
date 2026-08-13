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
import { EmailDigestReportSchema } from './entities'

export const EmailDigestReportFieldsMetadata = {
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

export const EmailDigestReportFilterFieldsEnumSchema = z.enum(
  extractFilterableFields(EmailDigestReportFieldsMetadata)
)
export const EmailDigestReportSortFieldsEnumSchema = z.enum(
  extractSortableFields(EmailDigestReportFieldsMetadata)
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
  [K in keyof typeof EmailDigestReportFieldsMetadata]: (typeof EmailDigestReportFieldsMetadata)[K] extends {
    sortable: true
  }
    ? (typeof EmailDigestReportFieldsMetadata)[K]
    : never
}>

/**
 * Helper to extract filterable column IDs at compile time
 */
type FilterableColumnIds = ExtractColumnIds<{
  [K in keyof typeof EmailDigestReportFieldsMetadata]: (typeof EmailDigestReportFieldsMetadata)[K] extends {
    filterable: true
  }
    ? (typeof EmailDigestReportFieldsMetadata)[K]
    : never
}>

/**
 * Helper to extract all column IDs at compile time
 */
type AllColumnIds = ExtractColumnIds<typeof EmailDigestReportFieldsMetadata>

/**
 * Compile-time arrays of column IDs derived from metadata
 */
export const EmailDigestReportAllColumnIds = [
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

export const EmailDigestReportSortableColumnIds = [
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

export const EmailDigestReportFilterableColumnIds = [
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
    FilterFieldsEnumSchema: EmailDigestReportFilterFieldsEnumSchema,
    SortFieldsEnumSchema: EmailDigestReportSortFieldsEnumSchema,
    fieldsMetadata: EmailDigestReportFieldsMetadata
  })

export const EmailDigestReportsGetResponseSchema =
  createListParamsSearchResultsOutputSchema({
    DataItemSchema: EmailDigestReportSchema,
    FilterFieldsEnumSchema: EmailDigestReportFilterFieldsEnumSchema,
    SortFieldsEnumSchema: EmailDigestReportSortFieldsEnumSchema,
    fieldsMetadata: EmailDigestReportFieldsMetadata
  })

/**
 * Pre-computed field mapping for EmailDigestReport fields.
 * Maps between columnId (used in UI) and field names (used in backend queries).
 * Computed once for the entire package for performance.
 */
export const EmailDigestReportFieldMapping = createListParamsFieldMapping(
  EmailDigestReportFieldsMetadata
)

/**
 * Type-safe mapping for EmailDigestReport fields.
 * Pre-computed bidirectional mapping between columnIds and field names for the entire package.
 */
export type EmailDigestReportFieldMapping = typeof EmailDigestReportFieldMapping
