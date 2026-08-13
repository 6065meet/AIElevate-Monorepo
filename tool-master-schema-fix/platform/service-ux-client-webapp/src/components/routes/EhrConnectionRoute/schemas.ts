import type { ColDef } from 'ag-grid-community'
import { z } from 'zod'
import { SortOrderEnumSchema } from '@/library-common-resources/validators/domains/Common/entities/sort'
import {
  type EHR_CONNECTION_ALL_COLUMNS,
  type EHR_CONNECTION_FILTER_KEYS,
  EHR_CONNECTION_SORTABLE_COLUMNS
} from '@/library-common-resources/validators/domains/UserPreferences'
import type { EhrConnectionRowData } from '@/src/stores/EhrConnectionStore'

/**
 * Valid filter keys for EhrConnectionStore
 * Derived from the common library filter configurations
 */
export type EhrConnectionFilterKey = (typeof EHR_CONNECTION_FILTER_KEYS)[number]

/**
 * Union type of valid column field names for EhrConnectionRowData
 * These are the actual properties that should be used as grid columns
 * Derived from the common library column definitions
 */
export type EhrConnectionColumnField =
  (typeof EHR_CONNECTION_ALL_COLUMNS)[number]

/**
 * Type for column definitions with restricted field names
 */
export type EhrConnectionColDef = ColDef<EhrConnectionRowData> & {
  field?: EhrConnectionColumnField
}

/**
 * Enum of URL-sortable fields for EHR connections.
 * The store limits active server-side sorting to ListParams-supported columns.
 * Derived from the common library sortable columns
 */
export const EhrConnectionSortFieldEnumSchema = z.enum(
  EHR_CONNECTION_SORTABLE_COLUMNS
)

/**
 * URL search parameter schema for EHR connection route
 * Filtering/sorting are persisted in the URL and used to build ListParams queries.
 */
export const ehrConnectionSearchSchema = z.object({
  // Sorting state persisted in URL and consumed by the server-side grid store
  // No defaults to allow saved state restoration
  sort: EhrConnectionSortFieldEnumSchema.optional(),
  sortOrder: SortOrderEnumSchema.optional(),

  // Filters - arrays of selected values
  names: z.array(z.string()).optional(),
  systems: z.array(z.string()).optional(),
  statuses: z.array(z.string()).optional(),
  descriptions: z.array(z.string()).optional()
})

export type EhrConnectionUrlState = z.infer<typeof ehrConnectionSearchSchema>

/**
 * Union type of sortable column field names
 * Derived directly from the sort enum in the search schema
 */
export type SortableEhrConnectionColumn = NonNullable<
  EhrConnectionUrlState['sort']
>
