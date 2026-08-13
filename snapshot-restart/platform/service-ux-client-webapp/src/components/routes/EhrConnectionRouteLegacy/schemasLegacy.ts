import type { ColDef } from 'ag-grid-community'
import { z } from 'zod'
import { SortOrderEnumSchema } from '@/library-common-resources/validators/domains/Common/entities/sort'
import {
  type EHR_CONNECTION_ALL_COLUMNS,
  type EHR_CONNECTION_FILTER_KEYS,
  EHR_CONNECTION_SORTABLE_COLUMNS
} from '@/library-common-resources/validators/domains/UserPreferences'
import type { EhrConnectionRowDataLegacy } from '@/src/stores/EhrConnectionStoreLegacy'

/**
 * Valid filter keys for EhrConnectionStoreLegacy
 * Derived from the common library filter configurations
 */
export type EhrConnectionFilterKeyLegacy =
  (typeof EHR_CONNECTION_FILTER_KEYS)[number]

/**
 * Union type of valid column field names for EhrConnectionRowDataLegacy
 * These are the actual properties that should be used as grid columns
 * Derived from the common library column definitions
 */
export type EhrConnectionColumnFieldLegacy =
  (typeof EHR_CONNECTION_ALL_COLUMNS)[number]

/**
 * Type for column definitions with restricted field names
 */
export type EhrConnectionColDefLegacy = ColDef<EhrConnectionRowDataLegacy> & {
  field?: EhrConnectionColumnFieldLegacy
}

/**
 * Enum of sortable fields for EHR connections (client-side sorting only)
 * Derived from the common library sortable columns
 */
export const EhrConnectionSortFieldEnumSchemaLegacy = z.enum(
  EHR_CONNECTION_SORTABLE_COLUMNS
)

/**
 * URL search parameter schema for EHR connection route
 * Note: All filtering and sorting are client-side only
 */
export const ehrConnectionSearchSchemaLegacy = z.object({
  // Sorting - client-side only, uses common SortOrderEnumSchema
  // No defaults to allow saved state restoration
  sort: EhrConnectionSortFieldEnumSchemaLegacy.optional(),
  sortOrder: SortOrderEnumSchema.optional()
})

export type EhrConnectionUrlStateLegacy = z.infer<
  typeof ehrConnectionSearchSchemaLegacy
>

/**
 * Union type of sortable column field names
 * Derived directly from the sort enum in the search schema
 */
export type SortableEhrConnectionColumnLegacy = NonNullable<
  EhrConnectionUrlStateLegacy['sort']
>
