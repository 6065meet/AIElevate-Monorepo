/**
 * Centralized chart color definitions using CSS custom properties.
 * Kept in libs/ so both stores and UI components can import without
 * creating a store → UI layer dependency.
 */

export interface ChartColorSet {
  line: string
  fillTop: string
  fillBottom: string
}

/**
 * Gradient orientation for linear gradients.
 * - 'horizontal': Left to right gradient (for horizontal/stacked bar charts)
 * - 'vertical': Top to bottom gradient (for vertical bar charts)
 */
export type GradientOrientation = 'horizontal' | 'vertical'

/**
 * Configuration for creating a linear gradient.
 */
export interface GradientConfig {
  id: string
  colorSet: ChartColorSet
  orientation?: GradientOrientation
}

/**
 * Array of color sets for chart elements.
 * Colors cycle through this array when more data points than colors exist.
 */
export const chartColors: ChartColorSet[] = [
  {
    line: 'var(--tokens-chart-orange-line)',
    fillTop: 'var(--tokens-chart-orange-fill-top)',
    fillBottom: 'var(--tokens-chart-orange-fill-bottom)'
  },
  {
    line: 'var(--tokens-chart-violet-line)',
    fillTop: 'var(--tokens-chart-violet-fill-top)',
    fillBottom: 'var(--tokens-chart-violet-fill-bottom)'
  },
  {
    line: 'var(--tokens-chart-purple-line)',
    fillTop: 'var(--tokens-chart-purple-fill-top)',
    fillBottom: 'var(--tokens-chart-purple-fill-bottom)'
  },
  {
    line: 'var(--tokens-chart-blue-line)',
    fillTop: 'var(--tokens-chart-blue-fill-top)',
    fillBottom: 'var(--tokens-chart-blue-fill-bottom)'
  },
  {
    line: 'var(--tokens-chart-green-line)',
    fillTop: 'var(--tokens-chart-green-fill-top)',
    fillBottom: 'var(--tokens-chart-green-fill-bottom)'
  }
]

/**
 * Gray color for non-highlighted chart elements.
 * Used for segments that fall outside the top N items.
 */
export const grayChartColor = 'var(--tokens-base-text-invert)'
export const grayChartBorderColor = 'var(--tokens-base-border)'
export const grayChartHoverColor = 'var(--tokens-base-border)'

/**
 * Array of solid colors for charts (uses the stroke/line colors from the design system).
 * These are used for charts where gradients are not desired (e.g., for better tooltip/legend integration).
 */
export const solidChartColors = [
  'hsl(var(--chart-series-1-stroke))',
  'hsl(var(--chart-series-2-stroke))',
  'hsl(var(--chart-series-3-stroke))',
  'hsl(var(--chart-series-4-stroke))',
  'hsl(var(--chart-series-5-stroke))'
]

/**
 * Creates linear gradient props based on orientation.
 * @param orientation - 'horizontal' for left-to-right, 'vertical' for top-to-bottom
 * @returns Gradient coordinate props for SVG linearGradient
 */
export function getGradientCoordinates(
  orientation: GradientOrientation = 'horizontal'
) {
  if (orientation === 'vertical') {
    return {
      x1: '0',
      y1: '0',
      x2: '0',
      y2: '1'
    }
  }
  // horizontal (default)
  return {
    x1: '0',
    y1: '0',
    x2: '1',
    y2: '0'
  }
}
