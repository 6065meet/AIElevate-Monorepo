import { PotentialRevenueValue } from '@/src/components/ui/PotentialRevenueValue'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

const TRANS_BASE = 'routes.claimFlow.2.columnInfo.potentialRevenue' as const

// Representative values for each legend row; rendered with the same component
// the grid cells use so the samples always match the real cell styling.
const POSITIVE_SAMPLE_VALUE = 12500
const ZERO_SAMPLE_VALUE = 0
const NEGATIVE_SAMPLE_VALUE = -1250
// Null routes through the component's real empty state (DisplayValue) so the
// no-value sample also can't drift from what the cells render.
const NO_VALUE_SAMPLE = null

/**
 * Tooltip body for the Potential Revenue column header info icon: a short
 * description of the metric followed by a legend explaining the cell styling
 * (green trending-up for positive, neutral zero, negative, and the empty
 * placeholder).
 */
export function ClaimFlowV2PotentialRevenueHeaderInfo() {
  const { t } = useTypedI18n()

  const legendRows = [
    {
      key: 'positive',
      sample: <PotentialRevenueValue value={POSITIVE_SAMPLE_VALUE} />,
      label: t(`${TRANS_BASE}.positive`)
    },
    {
      key: 'zero',
      sample: <PotentialRevenueValue value={ZERO_SAMPLE_VALUE} />,
      label: t(`${TRANS_BASE}.zero`)
    },
    {
      key: 'negative',
      sample: <PotentialRevenueValue value={NEGATIVE_SAMPLE_VALUE} />,
      label: t(`${TRANS_BASE}.negative`)
    },
    {
      key: 'noValue',
      sample: <PotentialRevenueValue value={NO_VALUE_SAMPLE} />,
      label: t(`${TRANS_BASE}.noValue`)
    }
  ]

  return (
    <span className="flex flex-col gap-2 text-sm font-normal">
      <span>{t(`${TRANS_BASE}.description`)}</span>
      {legendRows.map(row => (
        <span className="flex items-baseline gap-2" key={row.key}>
          <span className="min-w-20 shrink-0 whitespace-nowrap">
            {row.sample}
          </span>
          <span>{row.label}</span>
        </span>
      ))}
    </span>
  )
}
