import type React from 'react'
import { ColoredChartTooltip } from './ColoredChartTooltip'
import { chartColors } from './chartColors'

interface DeniedClaimsExpandedChartTooltipProps {
  /** Whether the Recharts tooltip is currently active */
  active: boolean | undefined
  // biome-ignore lint/suspicious/noExplicitAny: Recharts payload type
  payload: any[]
  /** The formatted x-axis label string for the hovered column */
  label: string
  /** Which bar segment is currently active (from hover or tooltip data) */
  activeData: { dataKey: string; index: number } | null
  /** Maps formatted tick label → raw bucket key for countData lookups */
  labelToKeyMap: Map<string, string>
  /** Maps bucket key → payer name → denied claim count */
  countData: Map<string, Record<string, number>> | undefined
  /** Maps payer name → hex color */
  colorMap: Map<string, string>
}

/**
 * Tooltip for the DeniedClaimsExpandedChart.
 * Shows the hovered payer's denied amount and claim count for the bucket.
 * Extracted from the chart to stay within the 150-line file guideline.
 */
export function DeniedClaimsExpandedChartTooltip({
  active,
  payload,
  label,
  activeData,
  labelToKeyMap,
  countData,
  colorMap
}: DeniedClaimsExpandedChartTooltipProps): React.ReactElement | null {
  if (!active || !payload || payload.length === 0 || !activeData) {
    return null
  }

  const payerName = activeData.dataKey
  const resolvedColor = colorMap.get(payerName) ?? chartColors[0].line
  const originalKey = labelToKeyMap.get(label) || label
  const count = countData?.get(originalKey)?.[payerName] ?? 0
  const activePayload = payload.find(
    // biome-ignore lint/suspicious/noExplicitAny: Recharts payload type
    (p: any) => p.dataKey === payerName
  )
  const value = activePayload?.value ?? 0

  return (
    <ColoredChartTooltip
      active={active}
      payload={
        activePayload
          ? [activePayload]
          : [
              {
                dataKey: payerName,
                value,
                name: payerName,
                color: resolvedColor
              }
            ]
      }
      label={label}
      color={resolvedColor}
      labelText={payerName}
      countData={{ [payerName]: count }}
      countLabel="common.deniedClaims"
    />
  )
}
