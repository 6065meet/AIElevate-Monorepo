import { Paragraph } from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { CHART_HEIGHT, TRANS_BASE } from './recoveryTimelineConstants'

/**
 * Empty state placeholder for the recovery timeline chart.
 */
export function RecoveryTimelineEmptyState() {
  const { t } = useTypedI18n()

  return (
    <div
      className="flex items-center justify-center"
      style={{ height: CHART_HEIGHT }}
    >
      <Paragraph tone="muted" variant="body">
        {t(`${TRANS_BASE}.empty`)}
      </Paragraph>
    </div>
  )
}
