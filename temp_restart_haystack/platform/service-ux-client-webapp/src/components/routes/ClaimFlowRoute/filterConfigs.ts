import { ensureValue } from '@/library-common-resources/utils/guards/ensureValue'
import { ClaimDomain } from '@/library-common-resources/validators/domains/Claim'
import type { ClaimTermsFilter } from '@/src/components/routes/ClaimFlowRoute/types'
import type { I18nHelpers } from '@/src/libs/i18n/i18nHelpers'
import { getDebugLogger } from '@/src/libs/logger'
import type { VisibleClaimFilters } from '@/src/stores/ClaimFlowStore'
import type { StaticFilterOption } from './ClaimFilter'
import {
  UNKNOWN_DENIAL_CODE,
  UNKNOWN_DENIAL_CODE_FILTER_VALUE
} from './constants'

/** Typed translation function — the no-interpolation overload of i18nHelpers `t`. */
type TFn = I18nHelpers['t']

const TRANS_BASE = 'routes.claimFlow.1.filters'

export interface FilterConfig {
  /**
   * API field name for search requests (and unique identifier for the filter)
   */
  searchField: ClaimTermsFilter
  /**
   * Translation key prefix for this filter
   */
  translationKeyPrefix: ClaimTermsFilter
  /**
   * Property name in claimFlowStore for the selected values
   */
  selectedValuesProperty: string
  /**
   * Property name in claimFlowStore for the visibility state
   */
  visibilityProperty: keyof VisibleClaimFilters
  /**
   * Property name for the show/hide condition (e.g., showPatientNameFilter)
   */
  showProperty: string
  /**
   * Optional client-side label renderer. Receives the raw API value and the
   * typed translation function, returns the display string. When omitted the
   * raw value is shown as-is.
   */
  renderLabel?: (value: string, t: TFn) => string
  /**
   * Optional static options that are always pinned at the top of the picker,
   * regardless of the current search term. Any dynamic option whose value (or
   * aliased value) matches a static option is suppressed to avoid duplication.
   * Receives the typed translation function so labels can be localised.
   */
  staticOptions?: (t: TFn) => StaticFilterOption[]
}

/**
 * Configuration for all claim filters
 * This makes it easy to add, remove, or modify filters
 */
export const FILTER_CONFIGS: FilterConfig[] = [
  {
    searchField: ensureValue<ClaimTermsFilter>('patientName'),
    translationKeyPrefix: 'patientName',
    selectedValuesProperty: 'selectedPatientNames',
    visibilityProperty: 'patientName',
    showProperty: 'showPatientNameFilter'
  },
  {
    searchField: ensureValue<ClaimTermsFilter>('id'),
    translationKeyPrefix: 'id',
    selectedValuesProperty: 'selectedClaimIds',
    visibilityProperty: 'id',
    showProperty: 'showClaimIdFilter'
  },
  {
    searchField: ensureValue<ClaimTermsFilter>('patientId'),
    translationKeyPrefix: 'patientId',
    selectedValuesProperty: 'selectedPatientIds',
    visibilityProperty: 'patientId',
    showProperty: 'showPatientIdFilter'
  },
  {
    searchField: ensureValue<ClaimTermsFilter>('payer'),
    translationKeyPrefix: 'payer',
    selectedValuesProperty: 'selectedPayers',
    visibilityProperty: 'payer',
    showProperty: 'showPayerFilter'
  },
  {
    searchField: ensureValue<ClaimTermsFilter>('claimStatus'),
    translationKeyPrefix: 'claimStatus',
    selectedValuesProperty: 'selectedClaimStatuses',
    visibilityProperty: 'claimStatus',
    showProperty: 'showClaimStatusFilter',
    renderLabel: (value, t) => {
      const result = ClaimDomain.validators.ClaimStatusSchema.safeParse(value)
      if (!result.success) {
        getDebugLogger().warn(
          `Invalid claim status encountered in filter: ${value}`
        )
        return value
      }
      return t(`routes.claimFlow.1.claimStatus.${result.data}`)
    }
  },
  {
    searchField: ensureValue<ClaimTermsFilter>('encounterId'),
    translationKeyPrefix: 'encounterId',
    selectedValuesProperty: 'selectedEncounterIds',
    visibilityProperty: 'encounterId',
    showProperty: 'showEncounterIdFilter'
  },
  {
    searchField: ensureValue<ClaimTermsFilter>('denialCodes'),
    translationKeyPrefix: 'denialCodes',
    selectedValuesProperty: 'selectedDenialCodes',
    visibilityProperty: 'denialCodes',
    showProperty: 'showDenialCodesFilter',
    // Maps the canonical empty-string filter value back to a readable label.
    renderLabel: (value, t) =>
      value === UNKNOWN_DENIAL_CODE_FILTER_VALUE
        ? t(`${TRANS_BASE}.denialCodes.unknownDenialCode`)
        : value,
    // The "no CARC code" entry is pinned at the top. The backend returns
    // UNKNOWN_DENIAL_CODE ('(unknown)') as an alias that must be suppressed
    // so this static entry is the sole representative in the picker.
    staticOptions: t => [
      {
        label: t(`${TRANS_BASE}.denialCodes.unknownDenialCode`),
        value: UNKNOWN_DENIAL_CODE_FILTER_VALUE,
        aliasValues: [UNKNOWN_DENIAL_CODE]
      }
    ]
  }
]

/**
 * Special filters that don't follow the standard pattern
 */
export const SPECIAL_FILTERS = {
  lastUpdated: {
    translationKeyPrefix: 'routes.claimFlow.1.filters.lastUpdated',
    visibilityProperty: 'lastUpdated',
    showProperty: 'showLastUpdatedFilter'
  },
  potentialRevenue: {
    translationKeyPrefix: 'routes.claimFlow.1.filters.potentialRevenue',
    visibilityProperty: 'potentialRevenue', // Filter visibility uses 'potentialRevenue'
    showProperty: 'showPotentialRevenueFilter'
  }
} as const

/**
 * All filter types that can be rendered, includes both regular and special filters
 */
export type FilterType = 'standard' | 'potentialRevenue' | 'lastUpdated'

/**
 * Extended filter configuration that includes special filters and their ordering
 */
export type ExtendedFilterConfig =
  | {
      type: 'standard'
      searchField: ClaimTermsFilter
      translationKeyPrefix: string
      visibilityProperty: keyof VisibleClaimFilters
      columnId: string
      config: FilterConfig
    }
  | {
      type: 'potentialRevenue' | 'lastUpdated'
      translationKeyPrefix: string
      visibilityProperty: keyof VisibleClaimFilters
      columnId: string
    }

/**
 * Helper function to get all filters (standard + special) sorted by column order.
 * This ensures filters appear in the same order as their corresponding columns.
 *
 * @param columnOrder - Array of column IDs in their display order
 * @returns Array of extended filter configs sorted by column order
 */
export function getFiltersSortedByColumnOrder(
  columnOrder: string[]
): ExtendedFilterConfig[] {
  // Create extended configs for all filters
  const allFilters: ExtendedFilterConfig[] = [
    // Standard filters from FILTER_CONFIGS
    ...FILTER_CONFIGS.map(config => ({
      type: 'standard' as const,
      searchField: config.searchField,
      translationKeyPrefix: config.translationKeyPrefix,
      visibilityProperty: config.visibilityProperty,
      columnId: config.visibilityProperty, // Use visibilityProperty as column ID
      config
    })),
    // Special filters
    {
      type: 'potentialRevenue' as const,
      translationKeyPrefix:
        SPECIAL_FILTERS.potentialRevenue.translationKeyPrefix,
      visibilityProperty: 'potentialRevenue' as keyof VisibleClaimFilters,
      columnId: 'potentialAmount' // Maps to column ID
    },
    {
      type: 'lastUpdated' as const,
      translationKeyPrefix: SPECIAL_FILTERS.lastUpdated.translationKeyPrefix,
      visibilityProperty: 'lastUpdated' as keyof VisibleClaimFilters,
      columnId: 'lastUpdated' // Maps to column ID
    }
  ]

  // Create a mapping of column ID to order index
  const columnOrderMap = new Map(columnOrder.map((id, index) => [id, index]))

  // Sort filters by their corresponding column order
  return allFilters.sort((a, b) => {
    const orderA = columnOrderMap.get(a.columnId) ?? Number.MAX_SAFE_INTEGER
    const orderB = columnOrderMap.get(b.columnId) ?? Number.MAX_SAFE_INTEGER
    return orderA - orderB
  })
}
