import { DollarSign } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import { Heading } from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

const TRANS_BASE = 'routes.emailDigestReport.atAGlance.noData' as const
const Selectors = TestSelectors.webapp.AtAGlanceWidgetSelectors

export const AtAGlanceEmptyState = observer(function AtAGlanceEmptyState() {
  const { t } = useTypedI18n()

  return (
    <div
      data-testid={Selectors.emptyState}
      className="flex flex-col items-center justify-center rounded-lg border border-[var(--tokens-base-border)] py-10 text-center"
    >
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--tokens-panel-bg)]">
        <DollarSign className="h-6 w-6 text-gray-500" aria-hidden="true" />
      </div>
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
})
