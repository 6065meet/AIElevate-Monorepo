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
import { EmailDigestSchedulersSchema } from './entities'

export const EmailDigestSchedulersFieldsMetadata = {
  id: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'id'
  },
  title: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'title'
  },
  email_subject: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'emailSubject'
  },
  recipients: {
    type: 'keyword',
    filterable: true,
    sortable: false, // Array field, sorting not supported
    columnId: 'recipients'
  },
  start_on: {
    type: 'date',
    filterable: true,
    sortable: true,
    columnId: 'startOn'
  },
  frequency: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'frequency'
  },
  status: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'status'
  },
  crontab: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'crontab'
  },
  recipients_count: {
    type: 'float',
    filterable: true,
    sortable: true,
    columnId: 'recipientsCount'
  },
  next_send_date: {
    type: 'date',
    filterable: true,
    sortable: true,
    columnId: 'nextSendDate'
  }
} as const

export const EmailDigestSchedulersFilterFieldsEnumSchema = z.enum(
  extractFilterableFields(EmailDigestSchedulersFieldsMetadata)
)
export const EmailDigestSchedulersSortFieldsEnumSchema = z.enum(
  extractSortableFields(EmailDigestSchedulersFieldsMetadata)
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
  [K in keyof typeof EmailDigestSchedulersFieldsMetadata]: (typeof EmailDigestSchedulersFieldsMetadata)[K] extends {
    sortable: true
  }
    ? (typeof EmailDigestSchedulersFieldsMetadata)[K]
    : never
}>

/**
 * Helper to extract filterable column IDs at compile time
 */
type FilterableColumnIds = ExtractColumnIds<{
  [K in keyof typeof EmailDigestSchedulersFieldsMetadata]: (typeof EmailDigestSchedulersFieldsMetadata)[K] extends {
    filterable: true
  }
    ? (typeof EmailDigestSchedulersFieldsMetadata)[K]
    : never
}>

/**
 * Helper to extract all column IDs at compile time
 */
type AllColumnIds = ExtractColumnIds<typeof EmailDigestSchedulersFieldsMetadata>

/**
 * Compile-time arrays of column IDs derived from metadata
 */
export const EmailDigestSchedulersAllColumnIds = [
  'id',
  'title',
  'emailSubject',
  'recipients',
  'startOn',
  'frequency',
  'status',
  'crontab',
  'recipientsCount',
  'nextSendDate'
] as const satisfies readonly AllColumnIds[]

export const EmailDigestSchedulersSortableColumnIds = [
  'id',
  'title',
  'emailSubject',
  'startOn',
  'frequency',
  'status',
  'crontab',
  'recipientsCount',
  'nextSendDate'
] as const satisfies readonly SortableColumnIds[]

export const EmailDigestSchedulersFilterableColumnIds = [
  'id',
  'title',
  'emailSubject',
  'recipients',
  'startOn',
  'frequency',
  'status',
  'crontab',
  'recipientsCount',
  'nextSendDate'
] as const satisfies readonly FilterableColumnIds[]

export const EmailDigestSchedulersGetListParamsSchema =
  createOffsetPaginationListParamsSchema({
    FilterFieldsEnumSchema: EmailDigestSchedulersFilterFieldsEnumSchema,
    SortFieldsEnumSchema: EmailDigestSchedulersSortFieldsEnumSchema,
    fieldsMetadata: EmailDigestSchedulersFieldsMetadata
  })

export const EmailDigestSchedulersGetResponseSchema =
  createListParamsSearchResultsOutputSchema({
    DataItemSchema: EmailDigestSchedulersSchema,
    FilterFieldsEnumSchema: EmailDigestSchedulersFilterFieldsEnumSchema,
    SortFieldsEnumSchema: EmailDigestSchedulersSortFieldsEnumSchema,
    fieldsMetadata: EmailDigestSchedulersFieldsMetadata
  })

/**
 * Pre-computed field mapping for EmailDigestScheduler fields.
 * Maps between columnId (used in UI) and field names (used in backend queries).
 * Computed once for the entire package for performance.
 */
export const EmailDigestSchedulersFieldMapping = createListParamsFieldMapping(
  EmailDigestSchedulersFieldsMetadata
)

/**
 * Type-safe mapping for EmailDigestScheduler fields.
 * Pre-computed bidirectional mapping between columnIds and field names for the entire package.
 */
export type EmailDigestSchedulersFieldMapping =
  typeof EmailDigestSchedulersFieldMapping
