import { z } from 'zod'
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
import { EmailDigestReportsSchema } from './EmailDigestWidgetCommon'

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
    columnId: 'title',
    caseInsensitiveSort: true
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
  },
  'report_results.status': {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'status'
  }
} as const

export const EmailDigestReportsFilterFieldsEnumSchema = buildEnumSchema(
  extractFilterableFields(EmailDigestReportsFieldsMetadata)
)
export const EmailDigestReportsSortFieldsEnumSchema = buildEnumSchema(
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
  'emailSentAt',
  'status'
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
  'emailSentAt',
  'status'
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
  'emailSentAt',
  'status'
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

export const EmailDigestReportsPublicParamsSchema = z.object({
  // Restrict to alphanumeric, hyphens, and underscores to prevent path traversal.
  reportId: z.string().regex(/^[a-zA-Z0-9_-]+$/)
})

export const EmailDigestReportsPublicQuerySchema = z.object({
  access_token: z.string().regex(/^[a-f0-9]{48}$/)
})

export const EmailDigestReportsPublicReportDetailsSchema =
  EmailDigestReportsSchema

export const EmailDigestReportsPublicResponseSchema =
  EmailDigestReportsPublicReportDetailsSchema.pick({
    id: true,
    title: true,
    generated_at: true
  }).extend({
    html_content: z.string()
  })

export const EmailDigestReportsPublicValidateResponseSchema = z.object({
  valid: z.literal(true)
})

export const EmailDigestReportsSendEmailRequestSchema = z.object({
  recipients: z.array(z.string().email()).min(1),
  subject: z.string().min(1),
  reportTitle: z.string().min(1),
  reportId: z.string().regex(/^[a-zA-Z0-9_-]+$/),
  accessToken: z.string().regex(/^[a-f0-9]{48}$/)
})

export const EmailDigestReportsSendEmailResponseSchema = z.object({
  successfulRecipients: z.array(z.string().email()),
  failedRecipients: z.array(z.string().email())
})

/**
 * Schema for the binary PNG image response of a public email digest report.
 * Used by both api-webapp (public proxy) and report-generator (internal endpoint).
 * Uses z.custom to avoid referencing the Node.js Buffer global (unavailable in browsers).
 */
export const EmailDigestReportsPublicImageResponseSchema = z.custom<Buffer>(
  val => val instanceof Uint8Array
)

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
