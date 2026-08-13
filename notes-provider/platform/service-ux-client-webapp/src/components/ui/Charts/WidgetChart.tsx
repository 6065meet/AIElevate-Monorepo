import { observer } from 'mobx-react-lite'
import { Skeleton } from '@/service-design-system'
import {
  DEFAULT_MAX_SERIES,
  DEFAULT_OTHER_LABEL
} from '@/src/entities/charts/ChartDataBaseEntity'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { cn } from '@/src/libs/utils'
import type { DashboardKPIWidgetStore } from '@/src/stores/DashboardStore'
import { Chart } from './Chart'
import { ChartConfiguration } from './ChartConfiguration'

export interface WidgetChart {
  widgetStore: DashboardKPIWidgetStore
  isPrinting?: boolean
}

/**
 * Generic chart component for displaying different types of charts
 */
export const WidgetChart = observer(
  ({ widgetStore, isPrinting = false }: WidgetChart) => {
    const { i18n } = useTypedI18n()

    if (!widgetStore.chartWasRequested) {
      return null
    }

    const chartData = widgetStore.chartData
    if (!chartData) {
      return (
        <>{widgetStore.isLoading && <Skeleton className="h-24 w-full" />}</>
      )
    }

    const chartType = widgetStore.chartType
    if (!chartType) {
      return null
    }

    // For area charts in print mode, don't show axis labels (per design requirements)
    // For other chart types, show axis labels when printing
    const shouldShowAxisLabels = isPrinting && chartType !== 'area'
    const xAxisLabel = shouldShowAxisLabels
      ? widgetStore.getXAxisLabel()
      : undefined
    const yAxisLabel = shouldShowAxisLabels
      ? widgetStore.getYAxisLabel()
      : undefined
    const labels = chartData.getLabels(DEFAULT_MAX_SERIES, DEFAULT_OTHER_LABEL)
    const numLabels = labels.length

    // Check if we have only one data point on the X-axis and the widget is configured for area chart
    // If so, switch to bar chart since area charts need at least 2 points to plot meaningfully
    const effectiveChartType =
      chartType === 'area' && chartData.length === 1
        ? chartData.supportsMultiSeries
          ? 'stacked_bar'
          : 'bar'
        : chartType
    // Create configuration with all the customizations

    const chartConfig = new ChartConfiguration({
      type: effectiveChartType,
      xAxisLabel,
      yAxisLabel,
      yAxisUnit: widgetStore.entity?.currentValue?.unit,
      yAxisUnitNamespace:
        widgetStore.options.yAxisUnitNamespace || 'common.unitsShort',
      tooltipUnitNamespace:
        widgetStore.options.tooltipUnitNamespace || 'common.unitsFull',
      isBoxed: false, // Remove border around chart area
      showYAxis: isPrinting,
      // X-axis ticks: area charts use fewer (12) to prevent date label overlap,
      // other charts can show more (31) as they typically have fewer data points
      xAxisMaxTicks: isPrinting ? (chartType === 'area' ? 12 : 31) : 6,
      legendAlign: 'center',
      legendVerticalAlign: 'bottom',
      legendMaxWidth: isPrinting ? 'none' : 'auto',
      legendLayout: isPrinting ? (numLabels > 5 ? 'grid' : 'wrap') : 'hidden',
      legendGridColumns: isPrinting ? 3 : 2,
      legendLabelMaxWidth: isPrinting ? 'none' : 100,
      legendSortOn: widgetStore.sortOn,
      legendSortDirection: widgetStore.sortDirection,
      seriesSortOn: widgetStore.sortOn,
      seriesSortDirection: widgetStore.sortDirection,
      legendClassName: cn({
        'pl-16 text-[#252525] text-[1.125rem] leading-[150%] font-normal pb-4 mr-[2.5rem] mb-4':
          isPrinting,
        'gap-x-[2.5rem]': isPrinting && numLabels < 5,
        'gap-x-4 gap-y-2': isPrinting && numLabels >= 5
      }),
      chartClassName: cn(
        isPrinting ? 'max-h-[42.25rem]' : 'max-h-[13.6875rem]'
      ),
      legendSwatchClassName: isPrinting
        ? 'w-[1.25rem] h-[1.25rem] rounded-[0.125rem] mr-[0.125rem]'
        : undefined,
      isAnimationActive: !isPrinting
    })

    return (
      <Chart
        chart={chartData}
        config={chartConfig}
        testIdKey={`dashboard-kpi-widget--${widgetStore.id}--chart`}
        isLoading={widgetStore.isLoading}
      />
    )
  }
)
