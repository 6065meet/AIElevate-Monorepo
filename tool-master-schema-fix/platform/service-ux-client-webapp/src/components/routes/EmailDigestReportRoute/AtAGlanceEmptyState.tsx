import { DollarSign } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { EmailDigestReportEmptyState } from './EmailDigestReportEmptyState'

const TRANS_BASE = 'routes.emailDigestReport.atAGlance.noData' as const
const Selectors = TestSelectors.webapp.AtAGlanceWidgetSelectors

export const AtAGlanceEmptyState = observer(function AtAGlanceEmptyState() {
  const { t } = useTypedI18n()

  return (
    <EmailDigestReportEmptyState
      title={t(`${TRANS_BASE}.title`)}
      selectors={Selectors}
      isBordered={true}
      icon={<DollarSign className="h-6 w-6 text-gray-500" aria-hidden="true" />}
    />
  )
})
