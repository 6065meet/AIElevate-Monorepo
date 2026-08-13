import type { ColDef } from 'ag-grid-community'
import { z } from 'zod'
import {
  type CONTRACTS_ALL_COLUMNS,
  type CONTRACTS_FILTER_KEYS,
  CONTRACTS_SORTABLE_COLUMNS
} from '@/library-common-resources/validators/domains/UserPreferences/entities'

/**
 * Union type of valid column field names for ContractsRowData
 * These are the actual properties that should be used as grid columns
 */
export type ContractColumnField = (typeof CONTRACTS_ALL_COLUMNS)[number]

/**
 * Type for column definitions with restricted field names
 * Uses generic parameter to avoid circular dependency
 */
export type ContractColDef<T = unknown> = ColDef<T> & {
  field?: ContractColumnField
}

/**
 * TypeScript type for sortable contract fields
 */
export type SortableContractField = (typeof CONTRACTS_SORTABLE_COLUMNS)[number]

/**
 * TypeScript type for contract filter keys
 */
export type ContractFilterKey = (typeof CONTRACTS_FILTER_KEYS)[number]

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
  // No defaults to allow saved state restoration
  sort: z.enum(CONTRACTS_SORTABLE_COLUMNS).optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),

  // Filters - arrays of selected values. Only name-based params are supported;
  // there is no id-based payer/organization filter in the contracts UI, so we
  // don't accept id-based (`payers`/`organizations`) URL params that wouldn't
  // map to a visible filter.
  payerNames: z.array(z.string()).optional(),
  organizationNames: z.array(z.string()).optional(),
  statuses: z.array(z.string()).optional(),
  contracts: z.array(z.string()).optional()
})

export type ContractsUrlState = z.infer<typeof contractsSearchSchema>
