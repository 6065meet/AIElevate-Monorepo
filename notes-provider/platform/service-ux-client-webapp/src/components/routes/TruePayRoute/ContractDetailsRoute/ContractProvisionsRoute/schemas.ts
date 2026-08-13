import type { ColDef } from 'ag-grid-community'
import { z } from 'zod'
import { SortOrderEnumSchema } from '@/library-common-resources/validators/domains/Common/entities/sort'
import type {
  CONTRACT_PROVISIONS_ALL_COLUMNS,
  CONTRACT_PROVISIONS_FILTER_KEYS
} from '@/library-common-resources/validators/domains/UserPreferences'
import { CONTRACT_PROVISIONS_SORTABLE_COLUMNS } from '@/library-common-resources/validators/domains/UserPreferences'
import type { ContractProvisionEntity } from '@/src/entities/ContractProvisionEntity'

/**
 * Union type of valid column field names for ContractProvisionEntity
 * These are the actual properties that should be used as grid columns
 * Derived from the common library column definitions
 */
export type ContractProvisionColumnField =
  (typeof CONTRACT_PROVISIONS_ALL_COLUMNS)[number]

/**
 * Type for column definitions with restricted field names
 */
export type ContractProvisionColDef = ColDef<ContractProvisionEntity> & {
  field?: ContractProvisionColumnField
}

/**
 * TypeScript type for provision filter keys
 * Derived from the common library filter keys
 */
export type ContractProvisionFilterKey =
  (typeof CONTRACT_PROVISIONS_FILTER_KEYS)[number]

/**
 * Enum of sortable fields for contract provisions (client-side sorting only)
 * Derived from the common library sortable columns
 */
export const ContractProvisionSortFieldEnumSchema = z.enum(
  CONTRACT_PROVISIONS_SORTABLE_COLUMNS
)

/**
 * URL search parameter schema for contract provisions route
 * These parameters are used for server-side filtering and sorting
 */
export const contractProvisionsSearchSchema = z.object({
  // Sorting - server-side, uses common SortOrderEnumSchema
  // No defaults to allow saved state restoration
  sort: ContractProvisionSortFieldEnumSchema.optional(),
  sortOrder: SortOrderEnumSchema.optional(),

  // Filters - arrays to allow multi-select
  plan: z.array(z.string()).optional(),
  description: z.array(z.string()).optional()
})

export type ContractProvisionsUrlState = z.infer<
  typeof contractProvisionsSearchSchema
>

/**
 * Union type of sortable column field names
 * Derived directly from the sort enum in the search schema
 */
export type SortableProvisionColumn = NonNullable<
  ContractProvisionsUrlState['sort']
>
