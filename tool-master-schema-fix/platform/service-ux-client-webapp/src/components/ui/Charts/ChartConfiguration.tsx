import type { ReactElement } from 'react'
import type { CurveType } from 'recharts/types/shape/Curve'
import type { DashboardDomain } from '@/library-common-resources/validators/domains/Dashboard'
import {
  DEFAULT_MAX_SERIES,
  DEFAULT_OTHER_LABEL
} from '@/src/entities/charts/ChartDataBaseEntity'
import type { UnitNamespace } from '@/src/stores/DashboardStore'

/**
 * Chart configuration class that defines the settings for a chart and their defaults
 */
export class ChartConfiguration {
  /** Whether the chart is displayed in a boxed layout */
  isBoxed: boolean = false

  /** Chart type configuration - determines the visualization style */
  type?: 'area' | 'bar' | 'stacked_bar'

  /** Curve type for area charts - determines the interpolation style between points */
  curveType: CurveType

  /** CSS class name to apply to the chart container */
  chartClassName: string

  /** Label content for the X-axis (can be text or React component) */
  xAxisLabel?: string | number | ReactElement

  /** Text label for the Y-axis (can be text or React component) */
  yAxisLabel?: string | number | ReactElement

  /** Unit symbol or text to display with Y-axis values */
  yAxisUnit?: DashboardDomain.Unit

  /** Namespace for translating Y-axis units */
  yAxisUnitNamespace?: UnitNamespace

  /** Namespace for translating Tooltip units */
  tooltipUnitNamespace?: UnitNamespace

  /** Whether to display the Y-axis */
  showYAxis: boolean

  /** Whether to display the X-axis */
  showXAxis: boolean

  /** Maximum number of ticks to show on the X-axis */
  xAxisMaxTicks: number | undefined

  /** Optional edge padding for the X-axis to keep start/end tick labels from clipping */
  xAxisPadding?: { left?: number; right?: number }

  /** Maximum number of ticks to show on the Y-axis */
  yAxisMaxTicks: number

  /** Whether to display the legend */
  showLegend: boolean | undefined

  /** Horizontal alignment of the legend */
  legendAlign: 'left' | 'center' | 'right'

  /** Vertical alignment of the legend */
  legendVerticalAlign: 'top' | 'middle' | 'bottom'

  /** CSS class name to apply to the legend container */
  legendClassName: string

  /** CSS class name to apply to legend color swatches */
  legendSwatchClassName: string
  /**
   * Maximum width for legend before showing popover:
   * - 'auto': Automatically detect available width from parent container (default)
   * - number: Custom max width in pixels
   * - 'none': No max width constraints (useful for print mode)
   */
  legendMaxWidth: 'auto' | 'none' | number
  /** Maximum width for individual legend labels in pixels before truncating with ellipsis */
  legendLabelMaxWidth: 'none' | number
  /** Maximum width for individual legend labels in popover in pixels before truncating with ellipsis */
  legendPopoverLabelMaxWidth: number
  /**
   * Controls how zero values are handled in the legend:
   * - 'hide': Hide series with all zero values from the legend
   * - 'show': Show all series in the legend regardless of values
   */
  legendZeroHandling: 'hide' | 'show'
  /**
   * Controls the display order of legend labels:
   * - 'label': Sort legend labels alphabetically (default)
   * - 'value': Sort legend labels by their values
   * - 'unchanged': Keep the original order from the data
   */
  legendSortOn: 'label' | 'value' | 'unchanged'
  /**
   * Controls the sorting direction:
   * - 'asc': Sort legend labels in ascending order (based on legendSortOn)
   * - 'desc': Sort legend labels in descending order (based on legendSortOn)
   */
  legendSortDirection: 'asc' | 'desc'
  /**
   * Controls the display order of multiseries data (stacking order):
   * - 'label': Sort series by labels alphabetically
   * - 'value': Sort series by their values
   * - 'unchanged': Keep the original order from the data
   * - undefined: Use the same sorting as legendSortOn (default)
   */
  seriesSortOn?: 'label' | 'value' | 'unchanged'
  /**
   * Controls the sorting direction for multiseries data:
   * - 'asc': Sort series in ascending order (based on seriesSortOn)
   * - 'desc': Sort series in descending order (based on seriesSortOn)
   * - undefined: Use the same direction as legendSortDirection (default)
   */
  seriesSortDirection?: 'asc' | 'desc'
  /**
   * Controls the legend layout:
   * - 'auto': Default single-line layout with popover for overflow
   * - 'wrap': Allow legend items to wrap to new lines
   * - 'grid': Display legend items in a grid layout
   * - 'smart': Auto-hide legend if not all labels would fit (no popover)
   * - 'hidden': Do not show the legend
   */
  legendLayout: 'auto' | 'wrap' | 'grid' | 'smart' | 'hidden'
  /**
   * Number of columns for grid layout (only used when legendLayout is 'grid')
   * Default: 2, max is 4
   */
  legendGridColumns: number

  /**
   * Maximum number of series to show individually. Additional series will be grouped into "Other".
   * Set to null for no max
   * Default: see DEFAULT_MAX_SERIES
   */
  maxSeries: number | null

  /**
   * Label to use for the grouped "other" series when maxSeries is exceeded (used only if maxSeries is not null)
   * Default: See DEFAULT_OTHER_LABEL
   */
  otherLabel: string

  /**
   * Default label to use for single series charts when no label is provided
   * Default: ''
   */
  defaultSeriesLabel: string
  /**
   * Controls how zero values are handled in tooltips:
   * - 'hide': Always hide zero values from tooltips
   * - 'show': Always show zero values in tooltips
   * - 'smart': Hide zero values, but show them if they're the only value (prevents empty tooltips)
   */
  tooltipZeroHandling: 'hide' | 'show' | 'smart'

  /**
   * Controls the format of legend labels:
   * - 'label': Show only the label (default)
   * - 'labelWithValue': Show label with aggregate value in parentheses like "My Data ({value})"
   *   where {value} will be formatted using the yAxisUnit
   */
  legendLabelFormat: 'label' | 'labelWithValue'

  /** Whether chart animations are enabled */
  isAnimationActive: boolean

  /** Chart margin configuration for top, right, bottom, and left spacing */
  margin: { top?: number; right?: number; bottom?: number; left?: number }

  /**
   * Controls behavior when no data is available:
   * - 'empty-chart': Show an empty chart with axes and labels (default)
   * - 'no-data-message': Show a "No data available" message
   */
  noDataBehavior: 'empty-chart' | 'no-data-message'

  /**
   * Stroke color for the CartesianGrid horizontal lines.
   * Accepts any valid CSS color string.
   * Defaults to `hsl(var(--border))` which is appropriate for standard dashboard charts.
   * Override when the chart is rendered on a white/light background where --border resolves
   * to near-white (e.g., standalone report pages).
   */
  gridStroke: string

  constructor(overrides: Partial<ChartConfiguration> = {}) {
    this.isBoxed = overrides.isBoxed ?? false
    this.type = overrides.type
    this.curveType = overrides.curveType ?? 'monotone'
    this.chartClassName = overrides.chartClassName ?? ''
    this.xAxisLabel = overrides.xAxisLabel ?? undefined
    this.yAxisLabel = overrides.yAxisLabel ?? ''
    this.yAxisUnit = overrides.yAxisUnit
    this.yAxisUnitNamespace =
      overrides.yAxisUnitNamespace ?? 'common.unitsShort'
    this.tooltipUnitNamespace =
      overrides.tooltipUnitNamespace ?? 'common.unitsFull'
    this.showYAxis = overrides.showYAxis ?? false
    this.showXAxis = overrides.showXAxis ?? true
    this.xAxisMaxTicks = overrides.xAxisMaxTicks ?? undefined
    this.xAxisPadding = overrides.xAxisPadding ?? undefined
    this.yAxisMaxTicks = overrides.yAxisMaxTicks ?? 5
    this.showLegend = overrides.showLegend ?? undefined
    this.legendAlign = overrides.legendAlign ?? 'center'
    this.legendVerticalAlign = overrides.legendVerticalAlign ?? 'bottom'
    this.legendClassName = overrides.legendClassName ?? ''
    this.legendSwatchClassName = overrides.legendSwatchClassName ?? ''
    this.legendMaxWidth = overrides.legendMaxWidth ?? 'auto'
    this.legendLabelMaxWidth = overrides.legendLabelMaxWidth ?? 100
    this.legendPopoverLabelMaxWidth =
      overrides.legendPopoverLabelMaxWidth ?? 400
    this.legendZeroHandling = overrides.legendZeroHandling ?? 'hide'
    this.legendSortOn = overrides.legendSortOn ?? 'value'
    this.legendSortDirection = overrides.legendSortDirection ?? 'desc'
    this.seriesSortOn = overrides.seriesSortOn ?? undefined
    this.seriesSortDirection = overrides.seriesSortDirection ?? undefined
    this.legendLayout = overrides.legendLayout ?? 'smart'
    this.legendGridColumns = overrides.legendGridColumns ?? 2
    this.maxSeries = overrides.maxSeries ?? DEFAULT_MAX_SERIES
    this.otherLabel = overrides.otherLabel ?? DEFAULT_OTHER_LABEL
    this.defaultSeriesLabel = overrides.defaultSeriesLabel ?? ''
    this.tooltipZeroHandling = overrides.tooltipZeroHandling ?? 'smart'
    this.legendLabelFormat = overrides.legendLabelFormat ?? 'label'
    this.isAnimationActive = overrides.isAnimationActive ?? true
    this.margin = overrides.margin ?? {
      top: 12,
      left: 12,
      right: 12,
      bottom: 12
    }
    this.noDataBehavior = overrides.noDataBehavior ?? 'empty-chart'
    this.gridStroke = overrides.gridStroke ?? 'hsl(var(--border))'
  }
}
