import { observer } from 'mobx-react-lite'
import { useStores } from '@/src/hooks/useStores'

const TRANS_BASE = 'routes.emailDigestReport.atAGlance' as const

export type TrendUnit = 'currency' | 'count'

export interface TrendBadgeLabelProps {
  value: number
  percent: number
  /** Controls how `value` is formatted: 'currency' → compact USD, 'count' → integer */
  unit: TrendUnit
}

/**
 * Composes the localized trend-delta label rendered inside the design-system
 * TrendBadge: e.g. "$270 (+5%)" or "4 <strong>fewer</strong> (-2%)".
 */
export const TrendBadgeLabel = observer(function TrendBadgeLabel({
  value,
  percent,
  unit
}: TrendBadgeLabelProps) {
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

  return isCount ? (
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
})
