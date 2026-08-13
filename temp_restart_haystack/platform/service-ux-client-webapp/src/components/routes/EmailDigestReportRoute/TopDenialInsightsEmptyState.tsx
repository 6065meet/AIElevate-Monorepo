import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import { Heading } from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

const TRANS_BASE = 'routes.emailDigestReport.topDenialInsights.noData' as const
const Selectors = TestSelectors.webapp.TopDenialInsightsWidgetSelectors

export const TopDenialInsightsEmptyState = observer(
  function TopDenialInsightsEmptyState() {
    const { t } = useTypedI18n()

    return (
      <div
        data-testid={Selectors.emptyState}
        className="flex flex-col items-center justify-center py-10 text-center"
      >
        <Heading
          level={3}
          variant="h5"
          className="mb-2 font-bold text-[var(--tokens-nav-text-sub)]"
          testIdKey={Selectors.emptyStateTitleKey}
        >
          {t(`${TRANS_BASE}.title`)}
        </Heading>
        <p
          data-testid={Selectors.emptyStateMessage}
          className="text-sm text-[var(--tokens-nav-text-sub)]"
        >
          {t(`${TRANS_BASE}.message`)}
        </p>
      </div>
    )
  }
)
