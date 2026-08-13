import { observer } from 'mobx-react-lite'
import type { ReactNode } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import {
  DisplayValue,
  Eyebrow,
  MetricValue,
  TrendBadge
} from '@/service-design-system'
import { useStores } from '@/src/hooks/useStores'
import { TrendBadgeLabel } from './TrendBadgeLabel'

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
      className="flex flex-1 flex-col items-center gap-3 text-center print:break-inside-avoid"
    >
      {icon}

      <MetricValue size="d3" testIdKey={countTestIdKey}>
        <DisplayValue
          value={count}
          render={v => t('common.unitsFull.count', { count: v })}
        />
      </MetricValue>

      <Eyebrow>{label}</Eyebrow>

      <DisplayValue
        value={
          count != null && trendValue != null && trendPercent != null
            ? { trendValue, trendPercent }
            : null
        }
        fallback={null}
        render={({ trendValue: v, trendPercent: p }) => (
          <TrendBadge
            direction={v >= 0 ? 'positive' : 'negative'}
            testId={Selectors.trendBadge}
            testIdKey={trendTestIdKey}
          >
            <TrendBadgeLabel value={v} percent={p} unit="count" />
          </TrendBadge>
        )}
      />
    </div>
  )
})
