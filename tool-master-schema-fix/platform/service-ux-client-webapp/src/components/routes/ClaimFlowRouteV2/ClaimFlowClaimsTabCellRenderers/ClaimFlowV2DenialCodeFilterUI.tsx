import { denialCodeVariant } from '@/service-design-system'
import {
  UNKNOWN_DENIAL_CODE,
  UNKNOWN_DENIAL_CODE_LABEL_KEY
} from '@/src/components/routes/ClaimFlowRoute/constants'
import type { FilterUIConfig } from '@/src/components/ui/DataGrid'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import { ClaimFlowV2DenialCodeTagList } from './ClaimFlowV2DenialCodeTagList'

type TranslateFn = UseTypedI18n['t']

/**
 * Shared denial-code filter UI (claims, encounters, encounter-detail claims,
 * services): renders both the dropdown options and the selected trigger tags as
 * coloured denial-code chips. Both resolve their colour from the design system's
 * `denialCodeVariant`, so the filter stays in sync with the cell rendering.
 *
 * Accepts `t` to translate the "(unknown)" sentinel to a human-readable label
 * in the filter chip trigger, since the backend emits "(unknown)" for claims
 * that have no CARC code rather than a real denial code string.
 */
export function createClaimFlowV2DenialCodeFilterUIConfig(
  t: TranslateFn
): FilterUIConfig {
  return {
    triggerLabelMode: 'tags',
    renderOption: (value: string, label: string) => {
      const displayLabel =
        value === UNKNOWN_DENIAL_CODE ? t(UNKNOWN_DENIAL_CODE_LABEL_KEY) : label
      return (
        <ClaimFlowV2DenialCodeTagList
          items={[{ code: value, label: displayLabel }]}
          ariaLabel={displayLabel}
        />
      )
    },
    renderLabel: (value: string, label: string) =>
      value === UNKNOWN_DENIAL_CODE ? t(UNKNOWN_DENIAL_CODE_LABEL_KEY) : label,
    // Colour the selected trigger tags by code, matching the dropdown options.
    getTagVariant: item => denialCodeVariant(String(item.value ?? ''))
  }
}
