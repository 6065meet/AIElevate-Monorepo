import type { z } from 'zod'
import type {
  ContractsRowData,
  VisibleFilters
} from '@/src/stores/ContractsStore'
import { ENABLED_FILTERS } from '@/src/stores/ContractsStore'
import type { contractsSearchSchema } from './schemas'

/**
 * Interface representing the URL search parameters for contracts
 * Derived from the shared Zod schema for consistency
 */
export type ContractsUrlState = z.infer<typeof contractsSearchSchema>

/**
 * Determines which filters should be visible based on URL parameters
 * Any filter that has values in the URL should be made visible
 * Only considers filters that are enabled via feature flags
 */
export function getVisibleFiltersFromUrlState(
  urlState: ContractsUrlState
): Partial<VisibleFilters> {
  const visibleFilters: Partial<VisibleFilters> = {}

  if (ENABLED_FILTERS.payer && urlState.payers && urlState.payers.length > 0) {
    visibleFilters.payer = true
  }

  if (
    ENABLED_FILTERS.organizationIds &&
    urlState.organizations &&
    urlState.organizations.length > 0
  ) {
    visibleFilters.organizationIds = true
  }

  if (
    ENABLED_FILTERS.status &&
    urlState.statuses &&
    urlState.statuses.length > 0
  ) {
    visibleFilters.status = true
  }

  return visibleFilters
}

/**
 * Valid sortable fields from ContractsUrlState
 */
type SortableField = NonNullable<ContractsUrlState['sort']>

/**
 * Converts sort model to URL parameters
 */
export function sortModelToUrlParams(
  sortModel: {
    field: keyof ContractsRowData
    direction: 'asc' | 'desc'
  } | null
): { sort?: SortableField; sortOrder?: 'asc' | 'desc' } {
  if (!sortModel) return {}

  return {
    sort: sortModel.field,
    sortOrder: sortModel.direction
  }
}

/**
 * Converts URL parameters back to sort model
 * Returns null if sort field is invalid
 */
export function urlParamsToSortModel(
  sort?: string,
  sortOrder?: 'asc' | 'desc'
): { field: keyof ContractsRowData; direction: 'asc' | 'desc' } | null {
  if (!sort || !sortOrder) return null

  // Validate that the field is a valid sortable field
  const validSortFields: Array<keyof ContractsRowData> = [
    'contractName',
    'payer',
    'organizationIds',
    'effectiveDate',
    'endDate',
    'status'
  ]

  if (!validSortFields.includes(sort as keyof ContractsRowData)) {
    return null
  }

  return {
    field: sort as keyof ContractsRowData,
    direction: sortOrder
  }
}

/**
 * Removes undefined/empty values from an object for cleaner URLs
 */
export function cleanUrlParams<T>(
  params: Record<string, T>
): Record<string, T> {
  const cleaned: Record<string, T> = {}

  Object.entries(params).forEach(([key, value]) => {
    // Keep the value if it's not undefined, not null, and not an empty array
    if (
      value !== undefined &&
      value !== null &&
      !(Array.isArray(value) && value.length === 0)
    ) {
      cleaned[key] = value
    }
  })

  return cleaned
}
