import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { EmailDigestReportEmptyState } from './EmailDigestReportEmptyState'

const TRANS_BASE = 'routes.emailDigestReport.actionItems.noData' as const
const Selectors = TestSelectors.webapp.ActionItemsWidgetSelectors

export const ActionItemsEmptyState = observer(function ActionItemsEmptyState() {
  const { t } = useTypedI18n()

  return (
    <EmailDigestReportEmptyState
      title={t(`${TRANS_BASE}.title`)}
      selectors={Selectors}
    />
  )
})
