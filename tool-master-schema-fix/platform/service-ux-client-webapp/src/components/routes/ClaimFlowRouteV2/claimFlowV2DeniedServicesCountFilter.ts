import { z } from 'zod'
import { ClaimsV2FieldMapping } from '@/library-common-resources/validators/domains/ClaimsV2'
import type { BuildListParamsQueryConfig } from '@/library-common-resources/validators/domains/Common/entities/listParams'

export type ClaimFlowV2DeniedServicesCountRangeValue =
  | '3-or-less'
  | '4-to-7'
  | '8-or-more'

export const CLAIM_FLOW_V2_DENIED_SERVICES_COUNT_RANGE_VALUES: ClaimFlowV2DeniedServicesCountRangeValue[] =
  ['3-or-less', '4-to-7', '8-or-more']

export const ClaimFlowV2DeniedServicesCountRangeValueSchema = z.union([
  z.literal('3-or-less'),
  z.literal('4-to-7'),
  z.literal('8-or-more')
])

export const CLAIM_FLOW_V2_DENIED_SERVICES_COUNT_FILTER_TRANSLATION_BASE_PATH =
  'routes.claimFlow.2.tabs.claims.filters.deniedServicesCount' as const

type DeniedServicesCountFilterTranslationBasePath =
  typeof CLAIM_FLOW_V2_DENIED_SERVICES_COUNT_FILTER_TRANSLATION_BASE_PATH

type DeniedServicesCountRangeLabelSuffix =
  | 'threeOrLess'
  | 'fourToSeven'
  | 'eightOrMore'

type DeniedServicesCountRangeLabelKey =
  `${DeniedServicesCountFilterTranslationBasePath}.ranges.${DeniedServicesCountRangeLabelSuffix}`

const DENIED_SERVICES_COUNT_RANGE_LABEL_SUFFIXES: Record<
  ClaimFlowV2DeniedServicesCountRangeValue,
  DeniedServicesCountRangeLabelSuffix
> = {
  '3-or-less': 'threeOrLess',
  '4-to-7': 'fourToSeven',
  '8-or-more': 'eightOrMore'
}

export function buildDeniedServicesCountFilterOptions(): Array<{
  labelKey: DeniedServicesCountRangeLabelKey
  value: ClaimFlowV2DeniedServicesCountRangeValue
}> {
  return CLAIM_FLOW_V2_DENIED_SERVICES_COUNT_RANGE_VALUES.map(value => ({
    labelKey: `${CLAIM_FLOW_V2_DENIED_SERVICES_COUNT_FILTER_TRANSLATION_BASE_PATH}.ranges.${DENIED_SERVICES_COUNT_RANGE_LABEL_SUFFIXES[value]}`,
    value
  }))
}

type AdvancedFilterGroup = NonNullable<
  BuildListParamsQueryConfig['filterGroups']
>[number]

type AdvancedFilterAlternative = AdvancedFilterGroup[number]

const DENIED_SERVICES_COUNT_FIELD =
  ClaimsV2FieldMapping.columnIdToField.deniedServicesCount

const DENIED_SERVICES_COUNT_FILTER_ALTERNATIVES: Record<
  ClaimFlowV2DeniedServicesCountRangeValue,
  AdvancedFilterAlternative
> = {
  '3-or-less': [
    {
      field: DENIED_SERVICES_COUNT_FIELD,
      operator: 'lt',
      value: '4'
    }
  ],
  '4-to-7': [
    {
      field: DENIED_SERVICES_COUNT_FIELD,
      operator: 'gte',
      value: '4'
    },
    {
      field: DENIED_SERVICES_COUNT_FIELD,
      operator: 'lt',
      value: '8'
    }
  ],
  '8-or-more': [
    {
      field: DENIED_SERVICES_COUNT_FIELD,
      operator: 'gte',
      value: '8'
    }
  ]
}

const DENIED_SERVICES_COUNT_RANGE_VALUE_SET = new Set<string>(
  CLAIM_FLOW_V2_DENIED_SERVICES_COUNT_RANGE_VALUES
)

function isDeniedServicesCountRangeValue(
  value: string
): value is ClaimFlowV2DeniedServicesCountRangeValue {
  return DENIED_SERVICES_COUNT_RANGE_VALUE_SET.has(value)
}

export function buildDeniedServicesCountFilterGroups(
  ranges: string[] | undefined
): BuildListParamsQueryConfig['filterGroups'] | undefined {
  if (!ranges || ranges.length === 0) {
    return undefined
  }

  const alternatives: AdvancedFilterGroup = []
  const seenRanges = new Set<ClaimFlowV2DeniedServicesCountRangeValue>()

  for (const range of ranges) {
    if (!isDeniedServicesCountRangeValue(range) || seenRanges.has(range)) {
      continue
    }

    seenRanges.add(range)
    alternatives.push(DENIED_SERVICES_COUNT_FILTER_ALTERNATIVES[range])
  }

  return alternatives.length > 0 ? [alternatives] : undefined
}
