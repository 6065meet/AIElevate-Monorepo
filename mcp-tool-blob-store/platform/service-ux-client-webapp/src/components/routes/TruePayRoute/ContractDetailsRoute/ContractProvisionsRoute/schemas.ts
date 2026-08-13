import type { ColDef } from 'ag-grid-community'
import type { ContractProvisionEntity } from '@/src/entities/ContractProvisionEntity'

/**
 * Union type of valid column field names for ContractProvisionEntity
 * These are the actual properties that should be used as grid columns
 */
export type ContractProvisionColumnField = 'payer' | 'plan' | 'description'

/**
 * Type for column definitions with restricted field names
 */
export type ContractProvisionColDef = ColDef<ContractProvisionEntity> & {
  field?: ContractProvisionColumnField
}

/**
 * Sortable field values - single source of truth for sortable columns
 * Note: Backend doesn't support sorting yet, but we define this for future client-side sorting
 */
export const sortableProvisionFields = ['payer', 'plan', 'description'] as const

/**
 * TypeScript type for sortable provision fields
 */
export type SortableProvisionField = (typeof sortableProvisionFields)[number]

/**
 * Filter keys - single source of truth for filter configuration
 */
export const provisionFilterKeys = ['payer', 'plan', 'description'] as const

/**
 * TypeScript type for provision filter keys
 */
export type ContractProvisionFilterKey = (typeof provisionFilterKeys)[number]

/**
 * URL state schema for contract provisions route
 */
export interface ContractProvisionsUrlState {
  sort?: SortableProvisionField
  sortOrder?: 'asc' | 'desc'
  payer?: string[]
  plan?: string[]
  description?: string[]
}
