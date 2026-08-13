import { formatShortDateLabel } from './recoveryTimelineUtils'

interface XAxisTickProps {
  x?: number
  y?: number
  payload?: { value: number }
  ticks: number[]
  formatter?: (v: number) => string
  // Vertical distance (px) from the axis baseline to the label. Increased when a
  // guide tag is reserved below the axis so the date labels clear it.
  labelOffset?: number
}

/**
 * Custom X-axis tick renderer. Centers most labels, but anchors the first tick
 * to the start and the last tick to the end to prevent overflow.
 */
export function XAxisTick({
  x,
  y,
  payload,
  ticks,
  formatter = formatShortDateLabel,
  labelOffset = 12
}: XAxisTickProps) {
  if (x === undefined || y === undefined || !payload) return null
  const isFirst = payload.value === ticks[0]
  const isLast = payload.value === ticks[ticks.length - 1]
  const anchor = isFirst ? 'start' : isLast ? 'end' : 'middle'
  return (
    <text
      x={x}
      y={y}
      dy={labelOffset}
      textAnchor={anchor}
      fontSize={11}
      fill="var(--text-muted)"
    >
      {formatter(payload.value)}
    </text>
  )
}
