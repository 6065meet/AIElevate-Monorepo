import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import { Paragraph } from '@/service-design-system'
import { DisplayValue } from '@/src/components/ui/DisplayValue'
import { useStores } from '@/src/hooks/useStores'

const EmailDigestDrawerSelectors =
  TestSelectors.webapp.EmailDigestDrawerSelectors

const TRANS_BASE = 'routes.emailDigest.drawer' as const

interface ScheduleSummaryProps {
  scheduleSummary: string | null
  nextSendDisplay: string | null
}

export const ScheduleSummary = observer(function ScheduleSummary({
  scheduleSummary,
  nextSendDisplay
}: ScheduleSummaryProps) {
  const { rootStore } = useStores()
  const { t } = rootStore.i18nHelpers

  return (
    <div
      className="bg-muted rounded-lg p-4 space-y-2"
      data-testid={EmailDigestDrawerSelectors.scheduleSummary}
    >
      <Paragraph testIdKey={EmailDigestDrawerSelectors.scheduleTextKey}>
        <strong>{t(`${TRANS_BASE}.scheduleSummary.scheduleLabel`)}</strong>{' '}
        <DisplayValue value={scheduleSummary} />
      </Paragraph>
      <Paragraph
        testIdKey={EmailDigestDrawerSelectors.nextSendTextKey}
        className="text-muted-foreground"
      >
        <strong>{t(`${TRANS_BASE}.scheduleSummary.nextSendLabel`)}</strong>{' '}
        <DisplayValue value={nextSendDisplay} />
      </Paragraph>
    </div>
  )
})
