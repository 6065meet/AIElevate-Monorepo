import { z } from 'zod'
import { ClaimsV2FieldMapping } from '@/library-common-resources/validators/domains/ClaimsV2'
import type { BuildListParamsQueryConfig } from '@/library-common-resources/validators/domains/Common/entities/listParams'

export type ClaimFlowV2PotentialRevenueRangeValue =
  | '0-15k'
  | '15k-50k'
  | '50k-100k'
  | '100k-500k'
  | '500k+'

export const CLAIM_FLOW_V2_POTENTIAL_REVENUE_RANGE_VALUES: ClaimFlowV2PotentialRevenueRangeValue[] =
  ['0-15k', '15k-50k', '50k-100k', '100k-500k', '500k+']

export const ClaimFlowV2PotentialRevenueRangeValueSchema = z.union([
  z.literal('0-15k'),
  z.literal('15k-50k'),
  z.literal('50k-100k'),
  z.literal('100k-500k'),
  z.literal('500k+')
])

export const CLAIM_FLOW_V2_POTENTIAL_REVENUE_FILTER_TRANSLATION_BASE_PATH =
  'routes.claimFlow.2.filters.potentialAmount' as const

type PotentialRevenueFilterTranslationBasePath =
  typeof CLAIM_FLOW_V2_POTENTIAL_REVENUE_FILTER_TRANSLATION_BASE_PATH

type PotentialRevenueRangeLabelSuffix =
  | '0to15k'
  | '15kto50k'
  | '50kto100k'
  | '100kto500k'
  | '500kPlus'

type PotentialRevenueRangeLabelKey =
  `${PotentialRevenueFilterTranslationBasePath}.ranges.${PotentialRevenueRangeLabelSuffix}`

const POTENTIAL_REVENUE_RANGE_LABEL_SUFFIXES: Record<
  ClaimFlowV2PotentialRevenueRangeValue,
  PotentialRevenueRangeLabelSuffix
> = {
  '0-15k': '0to15k',
  '15k-50k': '15kto50k',
  '50k-100k': '50kto100k',
  '100k-500k': '100kto500k',
  '500k+': '500kPlus'
}

export function buildPotentialRevenueFilterOptions(): Array<{
  labelKey: PotentialRevenueRangeLabelKey
  value: ClaimFlowV2PotentialRevenueRangeValue
}> {
  return CLAIM_FLOW_V2_POTENTIAL_REVENUE_RANGE_VALUES.map(value => ({
    labelKey: `${CLAIM_FLOW_V2_POTENTIAL_REVENUE_FILTER_TRANSLATION_BASE_PATH}.ranges.${POTENTIAL_REVENUE_RANGE_LABEL_SUFFIXES[value]}`,
    value
  }))
}

type AdvancedFilterGroup = NonNullable<
  BuildListParamsQueryConfig['filterGroups']
>[number]

type AdvancedFilterAlternative = AdvancedFilterGroup[number]

const POTENTIAL_REVENUE_FILTER_ALTERNATIVES: Record<
  ClaimFlowV2PotentialRevenueRangeValue,
  Array<Omit<AdvancedFilterAlternative[number], 'field'>>
> = {
  '0-15k': [
    {
      operator: 'gte',
      value: '0'
    },
    {
      operator: 'lt',
      value: '15000'
    }
  ],
  '15k-50k': [
    {
      operator: 'gte',
      value: '15000'
    },
    {
      operator: 'lt',
      value: '50000'
    }
  ],
  '50k-100k': [
    {
      operator: 'gte',
      value: '50000'
    },
    {
      operator: 'lt',
      value: '100000'
    }
  ],
  '100k-500k': [
    {
      operator: 'gte',
      value: '100000'
    },
    {
      operator: 'lt',
      value: '500000'
    }
  ],
  '500k+': [
    {
      operator: 'gte',
      value: '500000'
    }
  ]
}

const POTENTIAL_REVENUE_RANGE_VALUE_SET = new Set<string>(
  CLAIM_FLOW_V2_POTENTIAL_REVENUE_RANGE_VALUES
)

function isPotentialRevenueRangeValue(
  value: string
): value is ClaimFlowV2PotentialRevenueRangeValue {
  return POTENTIAL_REVENUE_RANGE_VALUE_SET.has(value)
}

export function buildPotentialRevenueFilterGroups(
  ranges: string[] | undefined,
  field: string = ClaimsV2FieldMapping.columnIdToField.potentialAmount
): BuildListParamsQueryConfig['filterGroups'] | undefined {
  if (!ranges || ranges.length === 0) {
    return undefined
  }

  const alternatives: AdvancedFilterGroup = []
  const seenRanges = new Set<ClaimFlowV2PotentialRevenueRangeValue>()

  for (const range of ranges) {
    if (!isPotentialRevenueRangeValue(range) || seenRanges.has(range)) {
      continue
    }

    seenRanges.add(range)
    alternatives.push(
      POTENTIAL_REVENUE_FILTER_ALTERNATIVES[range].map(filter => ({
        ...filter,
        field
      }))
    )
  }

  return alternatives.length > 0 ? [alternatives] : undefined
}
