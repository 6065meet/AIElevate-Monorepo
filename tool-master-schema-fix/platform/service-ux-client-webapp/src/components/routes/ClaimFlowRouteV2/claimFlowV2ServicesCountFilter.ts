import { z } from 'zod'
import { ClaimsV2FieldMapping } from '@/library-common-resources/validators/domains/ClaimsV2'
import type { BuildListParamsQueryConfig } from '@/library-common-resources/validators/domains/Common/entities/listParams'

export type ClaimFlowV2ServicesCountRangeValue =
  | '3-or-less'
  | '4-to-7'
  | '8-or-more'

export const CLAIM_FLOW_V2_SERVICES_COUNT_RANGE_VALUES: ClaimFlowV2ServicesCountRangeValue[] =
  ['3-or-less', '4-to-7', '8-or-more']

export const ClaimFlowV2ServicesCountRangeValueSchema = z.union([
  z.literal('3-or-less'),
  z.literal('4-to-7'),
  z.literal('8-or-more')
])

export const CLAIM_FLOW_V2_SERVICES_COUNT_FILTER_TRANSLATION_BASE_PATH =
  'routes.claimFlow.2.tabs.claims.filters.servicesCount' as const

type ServicesCountFilterTranslationBasePath =
  typeof CLAIM_FLOW_V2_SERVICES_COUNT_FILTER_TRANSLATION_BASE_PATH

type ServicesCountRangeLabelSuffix =
  | 'threeOrLess'
  | 'fourToSeven'
  | 'eightOrMore'

type ServicesCountRangeLabelKey =
  `${ServicesCountFilterTranslationBasePath}.ranges.${ServicesCountRangeLabelSuffix}`

const SERVICES_COUNT_RANGE_LABEL_SUFFIXES: Record<
  ClaimFlowV2ServicesCountRangeValue,
  ServicesCountRangeLabelSuffix
> = {
  '3-or-less': 'threeOrLess',
  '4-to-7': 'fourToSeven',
  '8-or-more': 'eightOrMore'
}

export function buildServicesCountFilterOptions(): Array<{
  labelKey: ServicesCountRangeLabelKey
  value: ClaimFlowV2ServicesCountRangeValue
}> {
  return CLAIM_FLOW_V2_SERVICES_COUNT_RANGE_VALUES.map(value => ({
    labelKey: `${CLAIM_FLOW_V2_SERVICES_COUNT_FILTER_TRANSLATION_BASE_PATH}.ranges.${SERVICES_COUNT_RANGE_LABEL_SUFFIXES[value]}`,
    value
  }))
}

type AdvancedFilterGroup = NonNullable<
  BuildListParamsQueryConfig['filterGroups']
>[number]

type AdvancedFilterAlternative = AdvancedFilterGroup[number]

const SERVICES_COUNT_FIELD = ClaimsV2FieldMapping.columnIdToField.servicesCount

const SERVICES_COUNT_FILTER_ALTERNATIVES: Record<
  ClaimFlowV2ServicesCountRangeValue,
  AdvancedFilterAlternative
> = {
  '3-or-less': [
    {
      field: SERVICES_COUNT_FIELD,
      operator: 'lt',
      value: '4'
    }
  ],
  '4-to-7': [
    {
      field: SERVICES_COUNT_FIELD,
      operator: 'gte',
      value: '4'
    },
    {
      field: SERVICES_COUNT_FIELD,
      operator: 'lt',
      value: '8'
    }
  ],
  '8-or-more': [
    {
      field: SERVICES_COUNT_FIELD,
      operator: 'gte',
      value: '8'
    }
  ]
}

const SERVICES_COUNT_RANGE_VALUE_SET = new Set<string>(
  CLAIM_FLOW_V2_SERVICES_COUNT_RANGE_VALUES
)

function isServicesCountRangeValue(
  value: string
): value is ClaimFlowV2ServicesCountRangeValue {
  return SERVICES_COUNT_RANGE_VALUE_SET.has(value)
}

export function buildServicesCountFilterGroups(
  ranges: string[] | undefined
): BuildListParamsQueryConfig['filterGroups'] | undefined {
  if (!ranges || ranges.length === 0) {
    return undefined
  }

  const alternatives: AdvancedFilterGroup = []
  const seenRanges = new Set<ClaimFlowV2ServicesCountRangeValue>()

  for (const range of ranges) {
    if (!isServicesCountRangeValue(range) || seenRanges.has(range)) {
      continue
    }

    seenRanges.add(range)
    alternatives.push(SERVICES_COUNT_FILTER_ALTERNATIVES[range])
  }

  return alternatives.length > 0 ? [alternatives] : undefined
}
