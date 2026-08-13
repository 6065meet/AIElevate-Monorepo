import { ColoredChartTooltip } from './ColoredChartTooltip'

/**
 * Props for enhanced bar chart tooltip with count and amount
 */
interface BarChartTooltipProps {
  active?: boolean
  payload?: any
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
