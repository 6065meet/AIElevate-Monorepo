import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import { DisplayValue, Skeleton } from '@/service-design-system'
import { useStores } from '@/src/hooks/useStores'

const EmailDigestDrawerSelectors =
  TestSelectors.webapp.EmailDigestDrawerSelectors

const TRANS_BASE = 'routes.emailDigest.drawer' as const

interface ScheduleSummaryProps {
  isLoading: boolean
  scheduleSummary: string | null
  nextSendDisplay: string | null
}

export const ScheduleSummary = observer(function ScheduleSummary({
  isLoading,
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
      {isLoading ? (
        <>
          <Skeleton className="h-6 w-3/4 rounded" />
          <Skeleton className="h-5 w-2/3 rounded" />
        </>
      ) : (
        <>
          <p
            data-testid={EmailDigestDrawerSelectors.scheduleTextKey}
            className="text-[16px] leading-6 text-token-base-text"
          >
            <strong>{t(`${TRANS_BASE}.scheduleSummary.scheduleLabel`)}</strong>{' '}
            <DisplayValue value={scheduleSummary} />
          </p>
          <p
            data-testid={EmailDigestDrawerSelectors.nextSendTextKey}
            className="text-[14px] leading-5 text-[var(--text-muted)]"
          >
            <strong>{t(`${TRANS_BASE}.scheduleSummary.nextSendLabel`)}</strong>{' '}
            <DisplayValue value={nextSendDisplay} />
          </p>
        </>
      )}
    </div>
  )
})
