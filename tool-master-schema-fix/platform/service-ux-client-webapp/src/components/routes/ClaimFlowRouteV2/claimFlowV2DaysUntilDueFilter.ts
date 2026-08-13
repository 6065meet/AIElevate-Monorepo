import { z } from 'zod'
import { ClaimsV2FieldMapping } from '@/library-common-resources/validators/domains/ClaimsV2'
import type { BuildListParamsQueryConfig } from '@/library-common-resources/validators/domains/Common/entities/listParams'
import { EncounterFieldMapping } from '@/library-common-resources/validators/domains/Encounter'
import { ServiceFieldMapping } from '@/library-common-resources/validators/domains/Service'

export type ClaimFlowV2DaysUntilDueRangeValue =
  | '7-or-less'
  | '8-to-14'
  | '15-to-29'
  | '30-plus'

export const CLAIM_FLOW_V2_DAYS_UNTIL_DUE_RANGE_VALUES: ClaimFlowV2DaysUntilDueRangeValue[] =
  ['7-or-less', '8-to-14', '15-to-29', '30-plus']

export const ClaimFlowV2DaysUntilDueRangeValueSchema = z.union([
  z.literal('7-or-less'),
  z.literal('8-to-14'),
  z.literal('15-to-29'),
  z.literal('30-plus')
])

export const CLAIM_FLOW_V2_DAYS_UNTIL_DUE_FILTER_TRANSLATION_BASE_PATH =
  'routes.claimFlow.2.filters.daysUntilDue' as const

type DaysUntilDueFilterTranslationBasePath =
  typeof CLAIM_FLOW_V2_DAYS_UNTIL_DUE_FILTER_TRANSLATION_BASE_PATH

type DaysUntilDueRangeLabelSuffix =
  | 'sevenOrLess'
  | 'eightToFourteen'
  | 'fifteenToTwentyNine'
  | 'thirtyPlus'

type DaysUntilDueRangeLabelKey =
  `${DaysUntilDueFilterTranslationBasePath}.ranges.${DaysUntilDueRangeLabelSuffix}`

const DAYS_UNTIL_DUE_RANGE_LABEL_SUFFIXES: Record<
  ClaimFlowV2DaysUntilDueRangeValue,
  DaysUntilDueRangeLabelSuffix
> = {
  '7-or-less': 'sevenOrLess',
  '8-to-14': 'eightToFourteen',
  '15-to-29': 'fifteenToTwentyNine',
  '30-plus': 'thirtyPlus'
}

export function buildDaysUntilDueFilterOptions(): Array<{
  labelKey: DaysUntilDueRangeLabelKey
  value: ClaimFlowV2DaysUntilDueRangeValue
}> {
  return CLAIM_FLOW_V2_DAYS_UNTIL_DUE_RANGE_VALUES.map(value => ({
    labelKey: `${CLAIM_FLOW_V2_DAYS_UNTIL_DUE_FILTER_TRANSLATION_BASE_PATH}.ranges.${DAYS_UNTIL_DUE_RANGE_LABEL_SUFFIXES[value]}`,
    value
  }))
}

type AdvancedFilterGroup = NonNullable<
  BuildListParamsQueryConfig['filterGroups']
>[number]

type AdvancedFilterAlternative = AdvancedFilterGroup[number]

const CLAIMS_APPEAL_DEADLINE_FIELD =
  ClaimsV2FieldMapping.columnIdToField.daysUntilDue
const ENCOUNTER_APPEAL_DEADLINE_FIELD =
  EncounterFieldMapping.columnIdToField.daysUntilDue
const SERVICE_DAYS_UNTIL_DUE_FIELD =
  ServiceFieldMapping.columnIdToField.daysUntilDue

const DAYS_UNTIL_DUE_RANGE_VALUE_SET = new Set<string>(
  CLAIM_FLOW_V2_DAYS_UNTIL_DUE_RANGE_VALUES
)

function isDaysUntilDueRangeValue(
  value: string
): value is ClaimFlowV2DaysUntilDueRangeValue {
  return DAYS_UNTIL_DUE_RANGE_VALUE_SET.has(value)
}

// Builds the OR-ed day-bucket alternatives against an arbitrary due-date field.
// Shared by the claims, encounter-claims and services lists so the bucket
// semantics (incl. overdue in "7 or less") stay identical across grids.
function buildDaysUntilDueFilterGroupsForField(
  field: string,
  ranges: string[] | undefined
): BuildListParamsQueryConfig['filterGroups'] | undefined {
  if (!ranges || ranges.length === 0) {
    return undefined
  }

  const alternatives: AdvancedFilterGroup = []
  const seenRanges = new Set<ClaimFlowV2DaysUntilDueRangeValue>()

  for (const range of ranges) {
    if (!isDaysUntilDueRangeValue(range) || seenRanges.has(range)) {
      continue
    }

    seenRanges.add(range)
    let minDays = 0
    let maxDaysExclusive: number | undefined

    switch (range) {
      case '7-or-less':
        minDays = 0
        maxDaysExclusive = 8
        break
      case '8-to-14':
        minDays = 8
        maxDaysExclusive = 15
        break
      case '15-to-29':
        minDays = 15
        maxDaysExclusive = 30
        break
      case '30-plus':
        minDays = 30
        maxDaysExclusive = undefined
        break
    }

    alternatives.push(
      buildDateWindowFilterAlternative(field, minDays, maxDaysExclusive)
    )
  }

  return alternatives.length > 0 ? [alternatives] : undefined
}

export function buildDaysUntilDueFilterGroups(
  ranges: string[] | undefined
): BuildListParamsQueryConfig['filterGroups'] | undefined {
  return buildDaysUntilDueFilterGroupsForField(
    CLAIMS_APPEAL_DEADLINE_FIELD,
    ranges
  )
}

export function buildServiceDaysUntilDueFilterGroups(
  ranges: string[] | undefined
): BuildListParamsQueryConfig['filterGroups'] | undefined {
  return buildDaysUntilDueFilterGroupsForField(
    SERVICE_DAYS_UNTIL_DUE_FIELD,
    ranges
  )
}

function toUtcIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10)
}

function buildDateWindowFilterAlternative(
  field: string,
  minDays: number,
  maxDaysExclusive?: number
): AdvancedFilterAlternative {
  const now = new Date()
  const today = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  )

  const clauses: AdvancedFilterAlternative = []

  // Lower bound only when minDays > 0. The lowest bucket ("7 days or less")
  // uses minDays = 0 and must include overdue claims (deadline before today,
  // i.e. negative days until due), so we omit the gte there.
  if (minDays > 0) {
    const start = new Date(today)
    start.setUTCDate(start.getUTCDate() + minDays)
    clauses.push({ field, operator: 'gte', value: toUtcIsoDate(start) })
  }

  if (typeof maxDaysExclusive === 'number') {
    const end = new Date(today)
    end.setUTCDate(end.getUTCDate() + maxDaysExclusive)
    clauses.push({ field, operator: 'lt', value: toUtcIsoDate(end) })
  }

  return clauses
}

const ENCOUNTER_DAYS_UNTIL_DUE_FILTER_ALTERNATIVES: Record<
  ClaimFlowV2DaysUntilDueRangeValue,
  AdvancedFilterAlternative
> = {
  '7-or-less': buildDateWindowFilterAlternative(
    ENCOUNTER_APPEAL_DEADLINE_FIELD,
    0,
    8
  ),
  '8-to-14': buildDateWindowFilterAlternative(
    ENCOUNTER_APPEAL_DEADLINE_FIELD,
    8,
    15
  ),
  '15-to-29': buildDateWindowFilterAlternative(
    ENCOUNTER_APPEAL_DEADLINE_FIELD,
    15,
    30
  ),
  '30-plus': buildDateWindowFilterAlternative(
    ENCOUNTER_APPEAL_DEADLINE_FIELD,
    30
  )
}

export function buildEncounterDaysUntilDueFilterGroups(
  ranges: string[] | undefined
): BuildListParamsQueryConfig['filterGroups'] | undefined {
  if (!ranges || ranges.length === 0) {
    return undefined
  }

  const alternatives: AdvancedFilterGroup = []
  const seenRanges = new Set<ClaimFlowV2DaysUntilDueRangeValue>()

  for (const range of ranges) {
    if (!isDaysUntilDueRangeValue(range) || seenRanges.has(range)) {
      continue
    }

    seenRanges.add(range)
    alternatives.push(ENCOUNTER_DAYS_UNTIL_DUE_FILTER_ALTERNATIVES[range])
  }

  return alternatives.length > 0 ? [alternatives] : undefined
}
