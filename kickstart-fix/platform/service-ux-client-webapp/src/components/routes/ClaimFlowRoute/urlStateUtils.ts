import type { CalendarDate } from '@internationalized/date'
import { parseDate } from '@internationalized/date'
import type { RangeValue } from '@react-types/shared'
import type { z } from 'zod'
import type { ClaimSummaryEntity } from '@/src/entities/ClaimSummaryEntity'
import type { VisibleClaimFilters } from '@/src/stores/ClaimFlowStore'
import type { claimFlowSearchSchema } from './schemas'

/**
 * Interface representing the URL search parameters for claim flow
 * Derived from the shared Zod schema for consistency
 */
export type ClaimFlowUrlState = z.infer<typeof claimFlowSearchSchema>

/**
 * Converts a date range to URL-safe string parameters
 */
export function dateRangeToUrlParams(range: RangeValue<CalendarDate> | null): {
  lastUpdatedFrom?: string
  lastUpdatedTo?: string
} {
  if (!range?.start || !range?.end) {
    return {}
  }

  return {
    lastUpdatedFrom: range.start.toString(),
    lastUpdatedTo: range.end.toString()
  }
}

/**
 * Converts URL parameters back to a date range
 */
export function urlParamsToDateRange(
  lastUpdatedFrom?: string,
  lastUpdatedTo?: string
): RangeValue<CalendarDate> | null {
  if (!lastUpdatedFrom || !lastUpdatedTo) {
    return null
  }

  try {
    return {
      start: parseDate(lastUpdatedFrom),
      end: parseDate(lastUpdatedTo)
    }
  } catch {
    return null
  }
}

/**
 * Determines which filters should be visible based on URL parameters
 * Any filter that has values in the URL should be made visible
 */
export function getVisibleFiltersFromUrlState(
  urlState: ClaimFlowUrlState
): Partial<VisibleClaimFilters> {
  const visibleFilters: Partial<VisibleClaimFilters> = {}

  // Make filters visible if they have values in the URL
  if (urlState.patientNames?.length) {
    visibleFilters.patientName = true
  }
  if (urlState.claimIds?.length) {
    visibleFilters.id = true
  }
  if (urlState.patientIds?.length) {
    visibleFilters.patientId = true
  }
  if (urlState.payers?.length) {
    visibleFilters.payer = true
  }
  if (urlState.claimStatuses?.length) {
    visibleFilters.claimStatus = true
  }
  if (urlState.encounterIds?.length) {
    visibleFilters.encounterId = true
  }
  if (urlState.denialCodes?.length) {
    visibleFilters.denialCodes = true
  }
  if (urlState.lastUpdatedFrom && urlState.lastUpdatedTo) {
    visibleFilters.lastUpdated = true
  }
  if (urlState.potentialRevenueRange) {
    visibleFilters.potentialRevenue = true
  }

  return visibleFilters
}

/**
 * Converts sort model to URL parameters
 */
export function sortModelToUrlParams(
  sortModel: {
    field: keyof ClaimSummaryEntity
    direction: 'asc' | 'desc'
  } | null
): { sort?: string; sortOrder?: 'asc' | 'desc' } {
  if (!sortModel) {
    return {}
  }

  return {
    sort: String(sortModel.field),
    sortOrder: sortModel.direction
  }
}

/**
 * Converts URL parameters back to sort model
 * Returns null if sort field is invalid or not sortable
 */
export function urlParamsToSortModel(
  sort?: string,
  sortOrder?: 'asc' | 'desc'
): { field: keyof ClaimSummaryEntity; direction: 'asc' | 'desc' } | null {
  if (!sort || !sortOrder) {
    return null
  }

  // Valid sortable fields for ClaimSummaryEntity
  const validSortableFields: ReadonlyArray<keyof ClaimSummaryEntity> = [
    'id',
    'encounterId',
    'patientName',
    'patientId',
    'payer',
    'potentialAmount',
    'lastUpdated',
    'claimStatus',
    'allowedAmount',
    'billedAmount',
    'paidAmount',
    'deniedAmount'
  ]

  // Validate that the sort field is a valid sortable field
  if (!validSortableFields.includes(sort as keyof ClaimSummaryEntity)) {
    return null
  }

  return {
    field: sort as keyof ClaimSummaryEntity,
    direction: sortOrder
  }
}

/**
 * Removes undefined/empty values from an object for cleaner URLs
 * Specialized for ClaimFlowUrlState to maintain type safety
 */
export function cleanUrlParams(
  params: Partial<ClaimFlowUrlState>
): Partial<ClaimFlowUrlState> {
  const cleaned: Partial<ClaimFlowUrlState> = {}

  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      if (Array.isArray(value)) {
        if (value.length > 0) {
          // biome-ignore lint/suspicious/noExplicitAny: Type narrowing for dynamic key access
          cleaned[key as keyof ClaimFlowUrlState] = value as any
        }
      } else if (value !== '') {
        // biome-ignore lint/suspicious/noExplicitAny: Type narrowing for dynamic key access
        cleaned[key as keyof ClaimFlowUrlState] = value as any
      }
    }
  })

  return cleaned
}
