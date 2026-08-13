import { Stack, Text } from '@/service-design-system'
import {
  CLAIM_FLOW_V2_DAYS_UNTIL_DUE_URGENT_THRESHOLD,
  formatClaimFlowV2DaysUntilDue,
  isClaimFlowV2Expired
} from '@/src/components/routes/ClaimFlowRouteV2/claimFlowV2DaysUntilDue'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

const DAYS_UNTIL_DUE_ICON_SIZE = 14

// error/icon for the still-running countdown when it is urgent, and for the
// stopped timer on expired rows; the neutral icon token keeps a comfortable
// countdown from competing with the rows that need attention.
const ICON_URGENT_COLOR_CLASS = 'text-token-error-icon'
const ICON_NORMAL_COLOR_CLASS = 'text-token-base-text'

export interface ClaimFlowV2DaysUntilDueValueProps {
  value: number
}

/**
 * Renders a days-until-due count with the shared urgency styling: a running
 * timer icon plus red bold text when fewer than the urgent threshold of days
 * remain, and a stopped-timer icon plus "Expired N days ago" once the appeal
 * deadline has passed. Expired text is red but not bold — the row itself is
 * dimmed, so the cell does not also need to shout.
 * Shared by the grid cell renderer and any other days-until-due surface so the
 * treatment can never drift.
 */
export function ClaimFlowV2DaysUntilDueValue({
  value
}: ClaimFlowV2DaysUntilDueValueProps) {
  const { t } = useTypedI18n()

  const isExpired = isClaimFlowV2Expired(value)
  const isUrgent = value < CLAIM_FLOW_V2_DAYS_UNTIL_DUE_URGENT_THRESHOLD
  const label = formatClaimFlowV2DaysUntilDue(value, t)

  return (
    <Stack component="span" direction="row" spacing={0.5} alignItems="center">
      <StandardIcon
        type={isExpired ? 'timerOff' : 'timer'}
        size={DAYS_UNTIL_DUE_ICON_SIZE}
        className={isUrgent ? ICON_URGENT_COLOR_CLASS : ICON_NORMAL_COLOR_CLASS}
      />
      {isExpired ? (
        // Red at the inherited (non-bold) scale: expired rows are already
        // de-emphasised, so the colour alone carries the signal.
        <Text variant="inherit" tone="error">
          {label}
        </Text>
      ) : isUrgent ? (
        <Text variant="error">{label}</Text>
      ) : (
        <span>{label}</span>
      )}
    </Stack>
  )
}
