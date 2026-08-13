import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { EmailDigestReportEmptyState } from './EmailDigestReportEmptyState'

const TRANS_BASE = 'routes.emailDigestReport.keyUpdates.noData' as const
const Selectors = TestSelectors.webapp.KeyUpdatesWidgetSelectors

export const TopClaimsResolvedEmptyState = observer(
  function TopClaimsResolvedEmptyState() {
    const { t } = useTypedI18n()

    return (
      <EmailDigestReportEmptyState
        title={t(`${TRANS_BASE}.title`)}
        selectors={Selectors}
      />
    )
  }
)
