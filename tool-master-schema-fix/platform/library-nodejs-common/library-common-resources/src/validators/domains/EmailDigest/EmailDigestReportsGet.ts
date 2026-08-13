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
  description: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'description',
    caseInsensitiveSort: true
  },
  email_title: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'emailTitle',
    caseInsensitiveSort: true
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
  'report_results.status': {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'status'
  },
  'report_results.date_sent': {
    type: 'date',
    filterable: true,
    sortable: true,
    columnId: 'emailSentAt'
  }
} as const

export const EmailDigestReportsFilterFieldsEnumSchema = buildEnumSchema(
  extractFilterableFields(EmailDigestReportsFieldsMetadata)
)
export const EmailDigestReportsSortFieldsEnumSchema = buildEnumSchema(
  extractSortableFields(EmailDigestReportsFieldsMetadata)
)

const EmailDigestReportsDistinctFieldValues = extractDistinctableFields(
  EmailDigestReportsFieldsMetadata
)

export const EmailDigestReportsDistinctFieldsEnumSchema = buildEnumSchema(
  EmailDigestReportsDistinctFieldValues
)

const EmailDigestReportsResponseSortFieldValues = Array.from(
  new Set([
    ...extractSortableFields(EmailDigestReportsFieldsMetadata),
    ...EmailDigestReportsDistinctFieldValues
  ])
)

const EmailDigestReportsResponseSortFieldsEnumSchema = buildEnumSchema(
  EmailDigestReportsResponseSortFieldValues
)

const EmailDigestReportsDistinctDataItemSchema = z.record(
  z.string(),
  z.unknown()
)

export const EmailDigestReportsGetListParamsSchema =
  createOffsetPaginationListParamsSchema({
    FilterFieldsEnumSchema: EmailDigestReportsFilterFieldsEnumSchema,
    SortFieldsEnumSchema: EmailDigestReportsSortFieldsEnumSchema,
    DistinctFieldsEnumSchema: EmailDigestReportsDistinctFieldsEnumSchema,
    fieldsMetadata: EmailDigestReportsFieldsMetadata
  })

export const EmailDigestReportsGetResponseSchema =
  createListParamsSearchResultsOutputSchema({
    DataItemSchema: EmailDigestReportsSchema,
    DistinctDataItemSchema: EmailDigestReportsDistinctDataItemSchema,
    FilterFieldsEnumSchema: EmailDigestReportsFilterFieldsEnumSchema,
    SortFieldsEnumSchema: EmailDigestReportsResponseSortFieldsEnumSchema,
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
    description: true,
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
