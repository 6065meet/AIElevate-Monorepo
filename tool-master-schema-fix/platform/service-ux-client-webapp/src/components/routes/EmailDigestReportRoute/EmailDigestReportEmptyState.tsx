import { observer } from 'mobx-react-lite'
import type { ReactNode } from 'react'
import { Heading } from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

const TRANS_BASE = 'routes.emailDigestReport.noData' as const

type EmptyStateSelectors = {
  emptyState: string
  emptyStateTitleKey: string
  emptyStateMessage: string
}

type Props = {
  title: string
  selectors: EmptyStateSelectors
  icon?: ReactNode
  isBordered?: boolean
}

export const EmailDigestReportEmptyState = observer(
  function EmailDigestReportEmptyState({
    title,
    selectors,
    icon,
    isBordered = false
  }: Props) {
    const { t } = useTypedI18n()

    return (
      <div
        data-testid={selectors.emptyState}
        className={`flex flex-col items-center justify-center text-center ${isBordered ? 'rounded-lg border border-token-base-border py-10' : 'py-10'}`}
      >
        {icon != null && (
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-token-panel-bg">
            {icon}
          </div>
        )}
        <Heading
          level={3}
          variant="h5"
          className="mb-3 font-bold text-token-nav-text-sub"
          testIdKey={selectors.emptyStateTitleKey}
        >
          {title}
        </Heading>
        <p
          data-testid={selectors.emptyStateMessage}
          className="text-sm text-token-nav-text-sub"
        >
          {t(`${TRANS_BASE}.message`)}
        </p>
      </div>
    )
  }
)
