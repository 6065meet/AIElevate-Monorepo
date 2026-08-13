import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import { useStores } from '@/src/hooks/useStores'

const TRANS_BASE = 'routes.emailDigestReport.atAGlance' as const
const LastPeriodSelectors = TestSelectors.webapp.AtAGlanceWidgetSelectors

type TrendUnit = 'currency' | 'count'

interface TrendBadgeProps {
  value: number
  percent: number
  /** Controls how `value` is formatted: 'currency' → compact USD, 'count' → integer */
  unit: TrendUnit
  testIdKey: string
  /** data-testid for the badge container; defaults to the LastPeriodAtAGlance shared selector */
  trendBadgeTestId?: string
}

/**
 * Displays a trend delta badge: e.g. "↑ $270 (+5%)" or "↓ 4 (-2%)".
 * Positive values are styled green; negative values are styled red.
 */
export const TrendBadge = observer(function TrendBadge({
  value,
  percent,
  unit,
  testIdKey,
  trendBadgeTestId = LastPeriodSelectors.trendBadge
}: TrendBadgeProps) {
  const { rootStore } = useStores()
  const { t } = rootStore.i18nHelpers
  const isPositive = value >= 0
  const absValue = Math.abs(value)
  const absPercent = Math.abs(percent).toFixed(0)

  const formattedValue =
    unit === 'currency'
      ? t('common.unitsShort.currency', { count: absValue })
      : t('common.unitsFull.count', { count: absValue })

  const isCount = unit === 'count'
  const partsKey = isPositive ? 'moreParts' : 'lessParts'
  const flatKey = isPositive ? 'more' : 'less'

  const labelJsx = isCount ? (
    <>
      {t(`${TRANS_BASE}.trend.count.${partsKey}.prefix`, {
        value: formattedValue
      })}
      <strong>{t(`${TRANS_BASE}.trend.count.${partsKey}.word`)}</strong>
      {t(`${TRANS_BASE}.trend.count.${partsKey}.suffix`, {
        percent: absPercent
      })}
    </>
  ) : (
    t(`${TRANS_BASE}.trend.currency.${flatKey}`, {
      value: formattedValue,
      percent: absPercent
    })
  )

  return (
    <span
      data-testid={trendBadgeTestId}
      data-testid-key={testIdKey}
      className={
        isPositive
          ? 'inline-flex items-center rounded bg-[#d1fae5] px-2 py-0.5'
          : 'inline-flex items-center rounded bg-red-100 px-2 py-0.5'
      }
    >
      <p
        className={
          isPositive
            ? 'text-xs font-medium text-[#065f46]'
            : 'text-xs font-medium text-red-700'
        }
      >
        {labelJsx}
      </p>
    </span>
  )
})
