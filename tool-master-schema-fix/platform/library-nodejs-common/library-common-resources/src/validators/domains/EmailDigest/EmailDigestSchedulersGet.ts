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
import { EmailDigestSchedulersSchema } from './entities'

export const EmailDigestSchedulersFieldsMetadata = {
  id: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'id'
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
    columnId: 'emailTitle'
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
  preview: {
    type: 'keyword',
    filterable: false, // Internal flag; excluded from generic list-param filtering
    sortable: false,
    columnId: 'preview'
  },
  recipients_count: {
    type: 'float',
    filterable: true,
    sortable: true,
    columnId: 'recipientsCount'
  },
  timezone: {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'timezone'
  },
  next_send_date: {
    type: 'date',
    filterable: true,
    sortable: true,
    columnId: 'nextSendDate'
  },
  'last_report_results.status': {
    type: 'keyword',
    filterable: true,
    sortable: true,
    columnId: 'lastReportResultsStatus'
  },
  'last_report_results.date_sent': {
    type: 'date',
    filterable: false,
    sortable: true,
    columnId: 'lastReportResultsDateSent'
  },
  organization_ids: {
    type: 'keyword',
    filterable: false, // Array field — backend filter support not yet confirmed; re-enable when ready
    sortable: false, // Array field, sorting not supported
    columnId: 'organizationIds'
  },
  organization_names: {
    type: 'keyword',
    filterable: true,
    sortable: false, // Array field, sorting not supported
    columnId: 'organizationNames'
  }
} as const

export const EmailDigestSchedulersFilterFieldsEnumSchema = buildEnumSchema(
  extractFilterableFields(EmailDigestSchedulersFieldsMetadata)
)
export const EmailDigestSchedulersSortFieldsEnumSchema = buildEnumSchema(
  extractSortableFields(EmailDigestSchedulersFieldsMetadata)
)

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
