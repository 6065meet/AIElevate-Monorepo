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
import { EmailDigestSchedulerSchema } from './entities'

export const EmailDigestSchedulerFieldsMetadata = {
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
  }
} as const

export const EmailDigestSchedulerFilterFieldsEnumSchema = z.enum(
  extractFilterableFields(EmailDigestSchedulerFieldsMetadata)
)
export const EmailDigestSchedulerSortFieldsEnumSchema = z.enum(
  extractSortableFields(EmailDigestSchedulerFieldsMetadata)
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
  [K in keyof typeof EmailDigestSchedulerFieldsMetadata]: (typeof EmailDigestSchedulerFieldsMetadata)[K] extends {
    sortable: true
  }
    ? (typeof EmailDigestSchedulerFieldsMetadata)[K]
    : never
}>

/**
 * Helper to extract filterable column IDs at compile time
 */
type FilterableColumnIds = ExtractColumnIds<{
  [K in keyof typeof EmailDigestSchedulerFieldsMetadata]: (typeof EmailDigestSchedulerFieldsMetadata)[K] extends {
    filterable: true
  }
    ? (typeof EmailDigestSchedulerFieldsMetadata)[K]
    : never
}>

/**
 * Helper to extract all column IDs at compile time
 */
type AllColumnIds = ExtractColumnIds<typeof EmailDigestSchedulerFieldsMetadata>

/**
 * Compile-time arrays of column IDs derived from metadata
 */
export const EmailDigestSchedulerAllColumnIds = [
  'id',
  'title',
  'emailSubject',
  'recipients',
  'startOn',
  'frequency',
  'status',
  'crontab'
] as const satisfies readonly AllColumnIds[]

export const EmailDigestSchedulerSortableColumnIds = [
  'id',
  'title',
  'emailSubject',
  'startOn',
  'frequency',
  'status',
  'crontab'
] as const satisfies readonly SortableColumnIds[]

export const EmailDigestSchedulerFilterableColumnIds = [
  'id',
  'title',
  'emailSubject',
  'recipients',
  'startOn',
  'frequency',
  'status',
  'crontab'
] as const satisfies readonly FilterableColumnIds[]

export const EmailDigestSchedulersGetListParamsSchema =
  createOffsetPaginationListParamsSchema({
    FilterFieldsEnumSchema: EmailDigestSchedulerFilterFieldsEnumSchema,
    SortFieldsEnumSchema: EmailDigestSchedulerSortFieldsEnumSchema,
    fieldsMetadata: EmailDigestSchedulerFieldsMetadata
  })

export const EmailDigestSchedulersGetResponseSchema =
  createListParamsSearchResultsOutputSchema({
    DataItemSchema: EmailDigestSchedulerSchema,
    FilterFieldsEnumSchema: EmailDigestSchedulerFilterFieldsEnumSchema,
    SortFieldsEnumSchema: EmailDigestSchedulerSortFieldsEnumSchema,
    fieldsMetadata: EmailDigestSchedulerFieldsMetadata
  })

/**
 * Pre-computed field mapping for EmailDigestScheduler fields.
 * Maps between columnId (used in UI) and field names (used in backend queries).
 * Computed once for the entire package for performance.
 */
export const EmailDigestSchedulerFieldMapping = createListParamsFieldMapping(
  EmailDigestSchedulerFieldsMetadata
)

/**
 * Type-safe mapping for EmailDigestScheduler fields.
 * Pre-computed bidirectional mapping between columnIds and field names for the entire package.
 */
export type EmailDigestSchedulerFieldMapping =
  typeof EmailDigestSchedulerFieldMapping
