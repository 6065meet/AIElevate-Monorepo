import type { ColDef } from 'ag-grid-community'
import { z } from 'zod'
import { SortOrderEnumSchema } from '@/library-common-resources/validators/domains/Common/entities/sort'
import type { EmailDigestReportsAllColumnIds } from '@/library-common-resources/validators/domains/EmailDigest/EmailDigestReportsGet.generated'
import {
  type EmailDigestSchedulersAllColumnIds,
  type EmailDigestSchedulersFilterableColumnIds,
  EmailDigestSchedulersSortableColumnIds
} from '@/library-common-resources/validators/domains/EmailDigest/EmailDigestSchedulersGet.generated'
import { EMAIL_DIGEST_REPORTS_SORTABLE_COLUMNS } from '@/library-common-resources/validators/domains/UserPreferences'
import type { EmailDigestReportEntity } from '@/src/entities/EmailDigestReportEntity'
import type { EmailDigestSchedulerEntity } from '@/src/entities/EmailDigestSchedulerEntity'

/**
 * Union type of valid column field names for EmailDigestSchedulerEntity
 * These are the actual properties that should be used as grid columns
 * Derived from the common library column definitions
 */
export type EmailDigestSchedulerColumnField =
  (typeof EmailDigestSchedulersAllColumnIds)[number]

/**
 * Type for column definitions with restricted field names
 */
export type EmailDigestSchedulerColDef = ColDef<EmailDigestSchedulerEntity> & {
  field?: EmailDigestSchedulerColumnField
}

/**
 * TypeScript type for email digest scheduler filter keys
 * Derived from the common library filter keys
 */
export type EmailDigestSchedulerFilterKey =
  (typeof EmailDigestSchedulersFilterableColumnIds)[number]

/**
 * Enum of sortable fields for email digest schedulers
 * Derived from the common library sortable columns
 */
export const EmailDigestSchedulerSortFieldEnumSchema = z.enum(
  EmailDigestSchedulersSortableColumnIds
)

/**
 * URL search parameter schema for email digest route
 * These parameters are used for server-side filtering and sorting
 */
export const emailDigestSchedulersSearchSchema = z.object({
  // Sorting - server-side, uses common SortOrderEnumSchema
  // No defaults to allow saved state restoration
  sort: EmailDigestSchedulerSortFieldEnumSchema.optional(),
  sortOrder: SortOrderEnumSchema.optional(),

  // Filters - arrays to allow multi-select
  title: z.array(z.string()).optional(),
  frequency: z.array(z.string()).optional(),
  status: z.array(z.string()).optional()
})

export type EmailDigestSchedulersUrlState = z.infer<
  typeof emailDigestSchedulersSearchSchema
>

/**
 * Union type of sortable column field names
 * Derived directly from the sort enum in the search schema
 */
export type SortableEmailDigestSchedulerColumn = NonNullable<
  EmailDigestSchedulersUrlState['sort']
>

/**
 * URL search parameter schema for the email digest drawer reports grid
 * Uses route-specific keys to avoid collisions with parent email digest grid params
 */
export const emailDigestReportsSearchSchema = z.object({
  reportsSort: z.enum(EMAIL_DIGEST_REPORTS_SORTABLE_COLUMNS).optional(),
  reportsSortOrder: SortOrderEnumSchema.optional(),
  reportsStatus: z
    .array(z.enum(['success', 'partial_success', 'failure']))
    .optional(),
  reportsSendDate: z.array(z.string()).optional(),
  reportsRecipients: z.array(z.string()).optional()
})

export type EmailDigestReportsUrlState = z.infer<
  typeof emailDigestReportsSearchSchema
>

/**
 * Union type of sortable report column field names
 */
export type SortableEmailDigestReportColumn = NonNullable<
  EmailDigestReportsUrlState['reportsSort']
>

/**
 * Union type of valid report column field names.
 */
export type EmailDigestReportColumnField =
  (typeof EmailDigestReportsAllColumnIds)[number]

/**
 * Type for generated reports column definitions with restricted field names.
 */
export type EmailDigestReportColDef = ColDef<EmailDigestReportEntity> & {
  field?: EmailDigestReportColumnField
}

/**
 * URL search parameter schema for the email digest details tab.
 * Supports opening the drawer directly in edit mode via ?mode=edit
 */
export const emailDigestDetailsSearchSchema = z.object({
  mode: z.enum(['edit']).optional()
})

export type EmailDigestDetailsUrlState = z.infer<
  typeof emailDigestDetailsSearchSchema
>
