import { InfoIcon } from 'lucide-react'
import { TestSelectors } from '@/library-common-resources/testing'
import { ContextHelp } from '@/src/components/ui/ContextHelp'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

const TRANS_BASE = 'routes.claimFlow' as const

/**
 * Info icon button that shows a tooltip explaining the claim list is filtered
 * from a saved email digest report. Shown when arriving from a report link.
 */
export function ClaimFlowReportSourceHint() {
  const { t } = useTypedI18n()

  return (
    <ContextHelp
      content={t(`${TRANS_BASE}.reportSourceHint`)}
      testIdKey={
        TestSelectors.webapp.ClaimFlowRouteSelectors.reportSourceInfoKey
      }
      ariaLabel={t(`${TRANS_BASE}.reportSourceHint`)}
    >
      <InfoIcon size={20} aria-hidden />
    </ContextHelp>
  )
}
