import type { ColDef } from 'ag-grid-community'
import { z } from 'zod'

/**
 * Union type of valid column field names for ContractsRowData
 * These are the actual properties that should be used as grid columns
 */
export type ContractColumnField =
  | 'contractName'
  | 'payer'
  | 'organizationIds'
  | 'effectiveDate'
  | 'endDate'
  | 'status'
  | 'actions'

/**
 * Type for column definitions with restricted field names
 * Uses generic parameter to avoid circular dependency
 */
export type ContractColDef<T = unknown> = ColDef<T> & {
  field?: ContractColumnField
}

/**
 * Sortable field values - single source of truth for sortable columns
 */
export const sortableContractFields = [
  'contractName',
  'payer',
  'organizationIds',
  'effectiveDate',
  'endDate',
  'status'
] as const

/**
 * TypeScript type for sortable contract fields
 */
export type SortableContractField = (typeof sortableContractFields)[number]

/**
 * Filter keys - single source of truth for filter configuration
 */
export const contractFilterKeys = ['payer', 'status', 'contractName'] as const

/**
 * TypeScript type for contract filter keys
 */
export type ContractFilterKey = (typeof contractFilterKeys)[number]

/**
 * Shared schema for URL search parameters for the contracts route
 * This ensures consistency and maintainability
 */
export const contractsSearchSchema = z.object({
  // Pagination - always included in URL for shareable links
  page: z.coerce.number().min(1).optional(),
  pageSize: z.coerce.number().min(10).max(500).optional(),

  // Search
  search: z.string().optional(),

  // Sorting - only include sortable fields
  sort: z.enum(sortableContractFields).optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),

  // Filters - arrays of selected values
  payers: z.array(z.string()).optional(),
  organizations: z.array(z.string()).optional(),
  statuses: z.array(z.string()).optional()
})

export type ContractsUrlState = z.infer<typeof contractsSearchSchema>
