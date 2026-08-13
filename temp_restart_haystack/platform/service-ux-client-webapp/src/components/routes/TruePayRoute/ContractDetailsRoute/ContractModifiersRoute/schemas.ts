import type { ColDef } from 'ag-grid-community'
import { z } from 'zod'
import { SortOrderEnumSchema } from '@/library-common-resources/validators/domains/Common/entities/sort'
import type {
  CONTRACT_MODIFIERS_ALL_COLUMNS,
  CONTRACT_MODIFIERS_FILTER_KEYS
} from '@/library-common-resources/validators/domains/UserPreferences'
import { CONTRACT_MODIFIERS_SORTABLE_COLUMNS } from '@/library-common-resources/validators/domains/UserPreferences'
import type { ContractModifierEntity } from '@/src/entities/ContractModifierEntity'

/**
 * Union type of valid column field names for ContractModifierEntity
 * These are the actual properties that should be used as grid columns
 * Derived from the common library column definitions
 */
export type ContractModifierColumnField =
  (typeof CONTRACT_MODIFIERS_ALL_COLUMNS)[number]

/**
 * Type for column definitions with restricted field names
 */
export type ContractModifierColDef = ColDef<ContractModifierEntity> & {
  field?: ContractModifierColumnField
}

/**
 * TypeScript type for modifier filter keys
 * Derived from the common library filter keys
 */
export type ContractModifierFilterKey =
  (typeof CONTRACT_MODIFIERS_FILTER_KEYS)[number]

/**
 * Enum of sortable fields for contract modifiers (client-side sorting only)
 * Derived from the common library sortable columns
 */
export const ContractModifierSortFieldEnumSchema = z.enum(
  CONTRACT_MODIFIERS_SORTABLE_COLUMNS
)

/**
 * URL search parameter schema for contract modifiers route
 * These parameters are used for server-side filtering and sorting
 */
export const contractModifiersSearchSchema = z.object({
  // Sorting - server-side, uses common SortOrderEnumSchema
  // No defaults to allow saved state restoration
  sort: ContractModifierSortFieldEnumSchema.optional(),
  sortOrder: SortOrderEnumSchema.optional(),

  // Filters - arrays to allow multi-select
  modifierDescription: z.array(z.string()).optional(),
  modifierCode: z.array(z.string()).optional(),
  licenseNumber: z.array(z.string()).optional(),
  planType: z.array(z.string()).optional(),
  payerModifierDescription: z.array(z.string()).optional()
})

export type ContractModifiersUrlState = z.infer<
  typeof contractModifiersSearchSchema
>

/**
 * Union type of sortable column field names
 * Derived directly from the sort enum in the search schema
 */
export type SortableModifierColumn = NonNullable<
  ContractModifiersUrlState['sort']
>
