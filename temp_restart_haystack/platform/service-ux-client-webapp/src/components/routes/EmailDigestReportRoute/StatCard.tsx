import { observer } from 'mobx-react-lite'
import type { ReactNode } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { DisplayValue, Heading } from '@/service-design-system'
import { useStores } from '@/src/hooks/useStores'
import { TrendBadge } from './TrendBadge'

const Selectors = TestSelectors.webapp.UserActivityWidgetSelectors

export interface StatCardProps {
  icon: ReactNode
  count: number | null | undefined
  label: string
  trendValue: number | null | undefined
  trendPercent: number | null | undefined
  cardTestIdKey: string
  countTestIdKey: string
  trendTestIdKey: string
}

export const StatCard = observer(function StatCard({
  icon,
  count,
  label,
  trendValue,
  trendPercent,
  cardTestIdKey,
  countTestIdKey,
  trendTestIdKey
}: StatCardProps) {
  const { rootStore } = useStores()
  const { t } = rootStore.i18nHelpers

  return (
    <div
      data-testid={Selectors.statCard}
      data-testid-key={cardTestIdKey}
      className="flex flex-1 flex-col items-center gap-3 text-center"
    >
      {icon}

      <Heading
        level={2}
        variant="h1"
        testIdKey={countTestIdKey}
        className="text-gray-900"
      >
        <DisplayValue
          value={count}
          render={v => t('common.unitsFull.count', { count: v })}
        />
      </Heading>

      <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
        {label}
      </p>

      <DisplayValue
        value={
          count != null && trendValue != null && trendPercent != null
            ? { trendValue, trendPercent }
            : null
        }
        fallback={null}
        render={({ trendValue: v, trendPercent: p }) => (
          <TrendBadge
            value={v}
            percent={p}
            unit="count"
            testIdKey={trendTestIdKey}
            trendBadgeTestId={Selectors.trendBadge}
          />
        )}
      />
    </div>
  )
})
