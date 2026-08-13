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
 * Enum of sortable fields for EHR connections (client-side sorting only)
 * Derived from the common library sortable columns
 */
export const EhrConnectionSortFieldEnumSchema = z.enum(
  EHR_CONNECTION_SORTABLE_COLUMNS
)

/**
 * URL search parameter schema for EHR connection route
 * Note: All filtering and sorting are client-side only
 */
export const ehrConnectionSearchSchema = z.object({
  // Sorting - client-side only, uses common SortOrderEnumSchema
  // No defaults to allow saved state restoration
  sort: EhrConnectionSortFieldEnumSchema.optional(),
  sortOrder: SortOrderEnumSchema.optional(),

  // Filters - arrays of selected values
  names: z.array(z.string()).optional(),
  systems: z.array(z.string()).optional(),
  statuses: z.array(z.string()).optional(),
  descriptions: z.array(z.string()).optional(),

  // force the legacy version if supported by feature flag - this is for testing and will be removed after migration
  legacy: z.boolean().optional()
})

export type EhrConnectionUrlState = z.infer<typeof ehrConnectionSearchSchema>

/**
 * Union type of sortable column field names
 * Derived directly from the sort enum in the search schema
 */
export type SortableEhrConnectionColumn = NonNullable<
  EhrConnectionUrlState['sort']
>
