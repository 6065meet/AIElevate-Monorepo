import { ColoredChartTooltip } from './ColoredChartTooltip'

/**
 * Props for enhanced bar chart tooltip with count and amount
 */
interface BarChartTooltipProps {
  active?: boolean
  // biome-ignore lint/suspicious/noExplicitAny: Recharts payload is complex
  payload?: any
  // biome-ignore lint/suspicious/noExplicitAny: Recharts uses any for TooltipProps, which is where this comes from
  label?: any
  color: string
  countData?: Record<string, number>
}

/**
 * Custom tooltip for bar chart showing denial codes with counts and amounts
 * @deprecated Use ColoredChartTooltip instead for new implementations
 */
export const BarChartTooltip = (props: BarChartTooltipProps) => {
  return <ColoredChartTooltip {...props} />
}
