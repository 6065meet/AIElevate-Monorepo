import { Text } from '@/service-design-system'

interface RecoveryTimelineLegendSeries {
  id: string
  label: string
  color: string
}

interface RecoveryTimelineLegendProps {
  series: RecoveryTimelineLegendSeries[]
}

/**
 * Horizontal legend listing the visible service lines beneath the stacked chart.
 * Series are rendered left-to-right in the same totals order as the chart stack
 * and the services picker.
 */
export function RecoveryTimelineLegend({
  series
}: RecoveryTimelineLegendProps) {
  if (series.length === 0) return null

  return (
    <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
      {series.map(line => (
        <span key={line.id} className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="inline-block h-3.5 w-3.5 shrink-0 rounded"
            style={{ backgroundColor: line.color }}
          />
          <Text variant="normal">{line.label}</Text>
        </span>
      ))}
    </div>
  )
}
