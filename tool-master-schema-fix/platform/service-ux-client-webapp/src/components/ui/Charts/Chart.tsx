import { observer } from 'mobx-react-lite'
import { useId } from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  XAxis,
  YAxis
} from 'recharts'
import type { AxisDomain } from 'recharts/types/util/types'
import { TestSelectors } from '@/library-common-resources/testing'
import { ensureValue } from '@/library-common-resources/utils/guards/ensureValue'
import type { DashboardDomain } from '@/library-common-resources/validators/domains/Dashboard'
import { Skeleton } from '@/service-design-system'
import { type UseTypedI18n, useTypedI18n } from '@/src/hooks/useTypedI18n'
import { cn } from '@/src/libs/utils'
import type { UnitNamespace } from '@/src/stores/DashboardStore/DashboardKPIWidgetStore'
import {
  type ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartTooltip,
  ChartTooltipContent
} from '../chart'
import { ChartConfiguration } from './ChartConfiguration'
import { ChartLegendSmart } from './ChartLegendSmart'
import { ChartLegendWithPopover } from './ChartLegendWithPopover'
import { CustomBarShape } from './CustomBarShape'
import { selectXAxisTickKeys } from './chartUtils'
import { FormattedChartLegendContent } from './FormattedChartLegendContent'
import type { ChartDataPoint, ChartProps, ChartSeries } from './interfaces'
import type { TooltipPayloadItem } from './interfaces/TooltipPayload'
import { NoDataAvailable } from './NoDataAvailable'

interface AxisLabelObject {
  value: string | number
  position?: string
  angle?: number
  offset?: number
  style?: React.CSSProperties
}
// Type guard to check if an item is a valid TooltipPayloadItem
const isValidTooltipPayloadItem = (
  item: unknown
): item is TooltipPayloadItem => {
  if (!item || typeof item !== 'object') return false

  if (!('value' in item)) return true

  const { value } = item

  return (
    value === null ||
    value === undefined ||
    typeof value === 'string' ||
    typeof value === 'number'
  )
}

// This should match the number of colors we have defined in index.css for --chart-series
const NUM_COLORS = 20

interface CustomTooltipContentProps {
  tooltipZeroHandling: 'show' | 'hide' | 'smart'
  unit?: DashboardDomain.Unit
  unitNamespace?: UnitNamespace
  chartConfig: ChartConfig
  t: UseTypedI18n['t']
  payload?: TooltipPayloadItem[]
  label?: string | number
  active?: boolean
  [key: string]: unknown
}

// Custom tooltip content component
const CustomTooltipContent = ({
  tooltipZeroHandling,
  unit,
  unitNamespace = 'common.unitsFull',
  chartConfig,
  t,
  ...props
}: CustomTooltipContentProps) => {
  // Helper function to format payload values
  const formatPayload = (
    payload: TooltipPayloadItem[]
  ): TooltipPayloadItem[] => {
    const mapped: TooltipPayloadItem[] = payload
      .filter(isValidTooltipPayloadItem)
      .map((item: TooltipPayloadItem) => {
        // Use the chartConfig to get the proper label for the dataKey
        const label = item.dataKey
          ? chartConfig[item.dataKey]?.label
          : undefined
        // Get the color from chartConfig to ensure tooltip swatches work correctly
        const color =
          (item.dataKey && chartConfig[item.dataKey]?.color) || item.color

        const value =
          unitNamespace && unit && typeof item.value === 'number'
            ? t(`${unitNamespace}.${unit}`, { count: Number(item.value) })
            : item.value

        // if there is no label, we render the value in the 'name' field so it shows on the left side
        return {
          ...item,
          name: label ? <div className="mr-2">{label}</div> : value,
          color: color, // Explicitly preserve/set the color for tooltip swatches
          value: label ? value : undefined
        }
      })
    return mapped
  }

  const originalPayload: TooltipPayloadItem[] = props.payload || []

  // Determine final payload based on tooltipZeroHandling
  let finalPayload = originalPayload

  if (tooltipZeroHandling !== 'show') {
    // Filter out zeros (with type safety)
    const filteredPayload = originalPayload
      .filter(isValidTooltipPayloadItem)
      .filter((item: TooltipPayloadItem) => {
        const value = item.value
        return value != null && Number(value) !== 0
      })

    finalPayload = filteredPayload

    if (tooltipZeroHandling === 'smart') {
      // If smart mode and we filtered out all items, but there was originally only one item,
      // show the original payload to avoid empty tooltips
      if (filteredPayload.length === 0 && originalPayload.length === 1) {
        finalPayload = originalPayload
      }
    }
  }

  const formattedPayload = formatPayload(finalPayload)

  return (
    <ChartTooltipContent
      indicator="line"
      {...props}
      // Safe: ChartTooltipContent renders `name` as a ReactNode, but Recharts
      // types its tooltip payload `name` as string | number, so our formatted
      // payload (which injects ReactNode labels) cannot satisfy the Recharts
      // Payload type without this cast at the third-party boundary.
      payload={
        formattedPayload as React.ComponentProps<
          typeof ChartTooltipContent
        >['payload']
      }
    />
  )
}

export const Chart = observer(
  ({
    chart,
    className,
    config,
    testId,
    testIdKey,
    isLoading = false
  }: ChartProps) => {
    // Determine default chart type based on multi-series support
    // For multi-series charts, use 'area' (which will stack automatically)
    // For single-series charts, use 'area'
    const defaultType: 'area' | 'bar' | 'stacked_bar' = 'area'
    const chartId = useId()

    // Create default configuration if none provided
    const configuration = config || new ChartConfiguration()

    // Use type from configuration or fallback to default
    const type = configuration.type || defaultType

    const {
      chartClassName,
      xAxisLabel,
      yAxisLabel,
      yAxisUnit,
      yAxisUnitNamespace,
      tooltipUnitNamespace,
      showYAxis,
      showXAxis,
      xAxisMaxTicks,
      xAxisPadding,
      yAxisMaxTicks,
      showLegend,
      legendAlign,
      legendVerticalAlign,
      legendClassName,
      legendSwatchClassName,
      legendMaxWidth,
      legendLabelMaxWidth,
      legendPopoverLabelMaxWidth,
      legendZeroHandling,
      legendSortOn,
      legendSortDirection,
      seriesSortOn,
      seriesSortDirection,
      legendLayout,
      legendGridColumns,
      maxSeries,
      otherLabel,
      defaultSeriesLabel,
      tooltipZeroHandling,
      legendLabelFormat,
      isAnimationActive,
      margin,
      isBoxed,
      noDataBehavior,
      gridStroke
    } = configuration

    const { t, tPlural, i18n, tUnsafe } = useTypedI18n()
    const translatedOtherLabel = i18n.exists(otherLabel)
      ? i18n.t(otherLabel)
      : otherLabel

    // Show loading skeleton
    if (isLoading) {
      return <Skeleton className={cn('h-[300px] w-full', className)} />
    }

    // Helper function to format legend labels based on legendLabelFormat
    const formatLegendLabel = (
      label: string,
      dataKey: string,
      rechartData: ChartDataPoint[]
    ): string => {
      if (legendLabelFormat === 'label') {
        return label
      }

      if (legendLabelFormat === 'labelWithValue') {
        // Calculate aggregate value for this series
        const aggregateValue = rechartData.reduce((total, dataPoint) => {
          const value = dataPoint[dataKey]
          return (
            total +
            (value != null && !Number.isNaN(Number(value)) ? Number(value) : 0)
          )
        }, 0)

        // Format the value using yAxisUnit if available
        const valueFormatted = yAxisUnit
          ? tUnsafe(`${yAxisUnitNamespace}.${yAxisUnit}`, {
              count: aggregateValue
            })
          : aggregateValue.toString()

        return `${label} (${valueFormatted})`
      }

      return label
    }

    // Get series labels
    const labels = chart.getLabels(maxSeries, translatedOtherLabel)
    if (labels.length === 0 && noDataBehavior === 'no-data-message') {
      return <NoDataAvailable className={className} t={t} />
    }
    const sanitizeText = (value: string) => {
      return value
        .replace(/[^a-zA-Z0-9\-_]/g, '-') // Replace non-alphanumeric chars with hyphens
        .replace(/-+/g, '-') // Replace multiple consecutive hyphens with single hyphen
        .replace(/^-|-$/g, '') // Remove leading/trailing hyphens
    }
    // Utility function to create safe IDs for HTML elements
    const createDataKey = (text: string, index: number): string => {
      const sanitizedText = sanitizeText(text)
      return `${chartId}-${index}-${sanitizedText}`
    }

    // Use multi-series data if the chart supports it and has more than 1 series
    const useMultiSeries = chart.supportsMultiSeries && labels.length > 1
    const populateChartDataMulti = () => {
      // Get multi-series data
      const multiSeriesData = chart.mapMultiSeriesChartData(
        maxSeries,
        translatedOtherLabel
      )

      if (multiSeriesData.length === 0) {
        return null
      }

      // Convert multi-series data to recharts format
      const rechartData = multiSeriesData.map(item => {
        const dataPoint: ChartDataPoint = {
          key: item.key,
          tick: item.tick,
          // Carry dateKey through so selectXAxisTickKeys can distribute ticks by calendar time.
          dateKey: item.dateKey
        }

        // Add each series as a property using safe data keys
        Object.entries(item.series).forEach(([seriesLabel, value], index) => {
          const safeDataKey = createDataKey(seriesLabel, index)
          dataPoint[safeDataKey] = value
        })

        return dataPoint
      })

      // Create series configuration for each label
      const series: ChartSeries[] = labels.map((label, index) => ({
        dataKey: createDataKey(label, index),
        label: label,
        color: `hsl(var(--chart-series-${(index % NUM_COLORS) + 1}-stroke))`,
        backgroundColor: `hsl(var(--chart-series-${(index % NUM_COLORS) + 1}-fill))`,
        stackId: type === 'area' || type === 'stacked_bar' ? 'stack' : undefined
      }))

      return { rechartData, series }
    }

    // Helper method to populate rechartData and series based on useMultiSeries
    const populateChartData = () => {
      if (useMultiSeries) return populateChartDataMulti()
      // Use single series data
      const singleSeriesData = chart.mapSingleSeriesChartData(
        maxSeries,
        translatedOtherLabel
      )

      if (singleSeriesData.length === 0) {
        return null
      }

      const rechartData: ChartDataPoint[] = singleSeriesData.map(item => ({
        key: item.key,
        tick: item.tick,
        // Carry dateKey through so selectXAxisTickKeys can distribute ticks by calendar time.
        dateKey: item.dateKey,
        value: item.value
      }))
      // Single series configuration
      const series: ChartSeries[] = [
        {
          dataKey: 'value',
          label: labels[0] || defaultSeriesLabel,
          color: 'hsl(var(--chart-series-1-stroke))',
          backgroundColor: 'hsl(var(--chart-series-1-fill))',
          stackId: undefined
        }
      ]

      return { rechartData, series }
    }

    // Helper function to generate empty chart data when no data is available
    const generateEmptyChartData = () => {
      // Create a single empty data point for the chart
      const emptyDataPoint: ChartDataPoint = {
        key: t('common.noChartDataToDisplay'),
        tick: '',
        value: 0
      }

      // If no labels are available, create a default single series
      if (labels.length === 0) {
        const series: ChartSeries[] = [
          {
            dataKey: 'value',
            label: defaultSeriesLabel,
            color: 'hsl(var(--chart-series-1-stroke))',
            backgroundColor: 'hsl(var(--chart-series-1-fill))',
            stackId: undefined
          }
        ]
        return { rechartData: [emptyDataPoint], series }
      }

      if (useMultiSeries && labels.length > 1) {
        // For multi-series, add each label as a series with 0 value
        labels.forEach((label, index) => {
          const safeDataKey = createDataKey(label, index)
          emptyDataPoint[safeDataKey] = 0
        })

        const series: ChartSeries[] = labels.map((label, index) => ({
          dataKey: createDataKey(label, index),
          label: label,
          color: `hsl(var(--chart-series-${(index % NUM_COLORS) + 1}-stroke))`,
          backgroundColor: `hsl(var(--chart-series-${(index % NUM_COLORS) + 1}-fill))`,
          stackId:
            type === 'area' || type === 'stacked_bar' ? 'stack' : undefined
        }))

        return { rechartData: [emptyDataPoint], series }
      } else {
        const series: ChartSeries[] = [
          {
            dataKey: 'value',
            label: labels[0] || defaultSeriesLabel,
            color: 'hsl(var(--chart-series-1-stroke))',
            backgroundColor: 'hsl(var(--chart-series-1-fill))',
            stackId: undefined
          }
        ]

        return { rechartData: [emptyDataPoint], series }
      }
    }

    let chartDataResult = populateChartData()

    // Handle no data case based on configuration
    if (!chartDataResult) {
      if (noDataBehavior === 'no-data-message') {
        return <NoDataAvailable className={className} t={t} />
      }

      // Replace chartDataResult with empty data to continue with normal flow
      chartDataResult = generateEmptyChartData()
    }

    const { rechartData, series } = chartDataResult

    // Create chart configuration
    const defaultChartConfig: ChartConfig = {}
    const chartConfig: ChartConfig = series.reduce((config, seriesItem) => {
      config[seriesItem.dataKey] = {
        label: seriesItem.label,
        color: seriesItem.color
      }
      return config
    }, defaultChartConfig)

    // Helper function to create legend-specific chart configuration with formatted labels
    const createLegendChartConfig = (
      seriesToUse: ChartSeries[]
    ): ChartConfig => {
      return seriesToUse.reduce<ChartConfig>((config, seriesItem) => {
        // Apply legend label formatting only for legend
        const labelFormatted = formatLegendLabel(
          seriesItem.label,
          seriesItem.dataKey,
          rechartData
        )
        config[seriesItem.dataKey] = {
          label: labelFormatted,
          color: seriesItem.color
        }
        return config
      }, {})
    }

    // Filter out series with all zero values for legend if legendZeroHandling is 'hide'
    let legendSeries = series
    let filteredChartConfig = chartConfig
    if (legendZeroHandling === 'hide' && useMultiSeries) {
      legendSeries = series.filter(seriesItem => {
        // Check if all values for this series are zero or null/undefined
        return rechartData.some(dataPoint => {
          const value = dataPoint[seriesItem.dataKey]
          return value != null && Number(value) !== 0
        })
      })

      // Create filtered chart configuration for legend with formatted labels
      filteredChartConfig = createLegendChartConfig(legendSeries)
    } else {
      // Create legend chart configuration with formatted labels for all series
      filteredChartConfig = createLegendChartConfig(legendSeries)
    }

    // Function to reassign colors based on sorted order to ensure consistent color assignment
    const reassignColorsToSortedSeries = (
      seriesToRecolor: ChartSeries[]
    ): ChartSeries[] => {
      return seriesToRecolor.map((seriesItem, index) => ({
        ...seriesItem,
        color: `hsl(var(--chart-series-${(index % NUM_COLORS) + 1}-stroke))`,
        backgroundColor: `hsl(var(--chart-series-${(index % NUM_COLORS) + 1}-fill))`
      }))
    }

    // Sort legend series based on legendSortOn
    if (useMultiSeries && legendSortOn !== 'unchanged') {
      switch (legendSortOn) {
        case 'value':
          // Sort by aggregate value (sum of all values for each series)
          legendSeries = [...legendSeries].sort((a, b) => {
            // Calculate sum for series a
            const sumA = rechartData.reduce(
              (total, dataPoint: ChartDataPoint) => {
                const value = dataPoint[a.dataKey]
                return (
                  total +
                  (value != null && !Number.isNaN(Number(value))
                    ? Number(value)
                    : 0)
                )
              },
              0
            )

            // Calculate sum for series b
            const sumB = rechartData.reduce(
              (total, dataPoint: ChartDataPoint) => {
                const value = dataPoint[b.dataKey]
                return (
                  total +
                  (value != null && !Number.isNaN(Number(value))
                    ? Number(value)
                    : 0)
                )
              },
              0
            )

            // Sort by sum value based on direction
            return legendSortDirection === 'asc' ? sumA - sumB : sumB - sumA
          })
          break
        case 'label':
          // Sort alphabetically by label, but ensure "other" label appears last when maxSeries is set
          legendSeries = [...legendSeries].sort((a, b) => {
            // If maxSeries is set, ensure the translatedOtherLabel always appears last
            if (maxSeries !== null && maxSeries < labels.length) {
              if (a.label === translatedOtherLabel)
                return legendSortDirection === 'asc' ? 1 : -1
              if (b.label === translatedOtherLabel)
                return legendSortDirection === 'asc' ? -1 : 1
            }
            return (
              a.label.localeCompare(b.label) *
              (legendSortDirection === 'asc' ? 1 : -1)
            )
          })
      }

      // Reassign colors based on the new sorted order for consistent color assignment
      legendSeries = reassignColorsToSortedSeries(legendSeries)

      // Update the filtered chart configuration to match the new order with formatted labels
      filteredChartConfig = createLegendChartConfig(legendSeries)
    }

    // Create separate series array for rendering (stacking order)
    // Default to using same sorting as legend unless explicitly overridden
    const effectiveSeriesSortOn = seriesSortOn ?? legendSortOn
    const effectiveSeriesSortDirection =
      seriesSortDirection ?? legendSortDirection

    let renderSeries = [...legendSeries]
    if (
      useMultiSeries &&
      effectiveSeriesSortOn !== 'unchanged' &&
      effectiveSeriesSortOn !== legendSortOn
    ) {
      switch (effectiveSeriesSortOn) {
        case 'value':
          // Sort by aggregate value (sum of all values for each series)
          renderSeries = [...renderSeries].sort((a, b) => {
            // Calculate sum for series a
            const sumA = rechartData.reduce(
              (total, dataPoint: ChartDataPoint) => {
                const value = dataPoint[a.dataKey]
                return (
                  total +
                  (value != null && !Number.isNaN(Number(value))
                    ? Number(value)
                    : 0)
                )
              },
              0
            )

            // Calculate sum for series b
            const sumB = rechartData.reduce(
              (total, dataPoint: ChartDataPoint) => {
                const value = dataPoint[b.dataKey]
                return (
                  total +
                  (value != null && !Number.isNaN(Number(value))
                    ? Number(value)
                    : 0)
                )
              },
              0
            )

            // Sort by sum value based on direction
            return effectiveSeriesSortDirection === 'asc'
              ? sumA - sumB
              : sumB - sumA
          })
          break
        case 'label':
          // Sort alphabetically by label, but ensure "other" label appears last when maxSeries is set
          renderSeries = [...renderSeries].sort((a, b) => {
            // If maxSeries is set, ensure the translatedOtherLabel always appears last
            if (maxSeries !== null && maxSeries < labels.length) {
              if (a.label === translatedOtherLabel)
                return effectiveSeriesSortDirection === 'asc' ? 1 : -1
              if (b.label === translatedOtherLabel)
                return effectiveSeriesSortDirection === 'asc' ? -1 : 1
            }
            return (
              a.label.localeCompare(b.label) *
              (effectiveSeriesSortDirection === 'asc' ? 1 : -1)
            )
          })
          break
      }

      // Reassign colors to render series based on their new sorted order for consistent color assignment
      renderSeries = reassignColorsToSortedSeries(renderSeries)
    } else if (
      useMultiSeries &&
      effectiveSeriesSortDirection !== legendSortDirection
    ) {
      // If only the direction is different, reverse the legend series order
      renderSeries = [...legendSeries].reverse()
      // Reassign colors to maintain consistency after reversing
      renderSeries = reassignColorsToSortedSeries(renderSeries)
    }

    // If legendOrder === 'unchanged', do nothing - keep the original order

    // Update chartConfig to use the colors from renderSeries to ensure tooltips match the chart
    const finalChartConfig: ChartConfig = renderSeries.reduce<ChartConfig>(
      (config, seriesItem) => {
        config[seriesItem.dataKey] = {
          label: seriesItem.label,
          color: seriesItem.color
        }
        return config
      },
      {}
    )

    // Determine if legend should be shown
    const finalShowLegend =
      legendLayout === 'hidden'
        ? false
        : (showLegend ?? legendSeries.length > 1)

    // Tick formatter for Y-axis
    const yAxisTickFormatter = showYAxis
      ? yAxisUnit
        ? (value: number, index: number) =>
            value === 0 && index === 0
              ? ''
              : tUnsafe(`${yAxisUnitNamespace}.${yAxisUnit}`, { count: value })
        : (value: number) => (value === 0 ? '' : value.toString())
      : () => ''

    // Tick formatter for X-axis
    const xAxisTickFormatter = (value: string) =>
      rechartData?.find(item => item.key === value)?.tick || value

    const xAxisTickKeys = selectXAxisTickKeys(rechartData, xAxisMaxTicks)

    // Calculate interval for X-axis based on xAxisMaxTicks
    const calculateXAxisInterval = () => {
      if (xAxisTickKeys) {
        return 0
      }

      if (
        !xAxisMaxTicks ||
        !rechartData ||
        rechartData.length <= xAxisMaxTicks
      ) {
        return 0 // Show all ticks if maxTicks is not set or data is small enough
      }
      // Calculate interval to show approximately xAxisMaxTicks
      return Math.ceil(rechartData.length / xAxisMaxTicks) - 1
    }

    const xAxisInterval = calculateXAxisInterval()

    // Create manual legend payload to ensure colors are correct for all chart types
    const manualLegendPayload = legendSeries.map(seriesItem => ({
      value: seriesItem.label,
      type: 'square' as const,
      color: seriesItem.color,
      dataKey: seriesItem.dataKey
    }))

    const legend = finalShowLegend && (
      <ChartLegend
        align={legendAlign}
        verticalAlign={legendVerticalAlign}
        payload={manualLegendPayload}
        content={
          legendLayout === 'auto' ? (
            <ChartLegendWithPopover
              config={filteredChartConfig}
              swatchClassName={legendSwatchClassName}
              maxWidth={legendMaxWidth === 'none' ? 'auto' : legendMaxWidth}
              labelMaxWidth={legendLabelMaxWidth}
              popoverLabelMaxWidth={legendPopoverLabelMaxWidth}
              className={cn(
                {
                  'justify-end': legendAlign === 'right',
                  'justify-start': legendAlign === 'left',
                  'justify-center': legendAlign === 'center',
                  'mt-4': legendVerticalAlign === 'bottom'
                },
                legendClassName
              )}
            />
          ) : legendLayout === 'smart' ? (
            <ChartLegendSmart
              config={filteredChartConfig}
              swatchClassName={legendSwatchClassName}
              maxWidth={legendMaxWidth === 'none' ? 'auto' : legendMaxWidth}
              labelMaxWidth={legendLabelMaxWidth}
              className={cn(
                {
                  'justify-end': legendAlign === 'right',
                  'justify-start': legendAlign === 'left',
                  'justify-center': legendAlign === 'center',
                  'mt-4': legendVerticalAlign === 'bottom'
                },
                legendClassName
              )}
            />
          ) : (
            <FormattedChartLegendContent
              config={filteredChartConfig}
              swatchClassName={legendSwatchClassName}
              className={cn(
                'gap-4',
                {
                  'justify-end': legendAlign === 'right',
                  'justify-start': legendAlign === 'left',
                  'justify-center': legendAlign === 'center',
                  'flex-wrap': legendLayout === 'wrap',
                  'grid mx-auto w-fit self-center': legendLayout === 'grid',
                  'mt-4': legendVerticalAlign === 'bottom'
                },
                legendLayout === 'grid' &&
                  (legendGridColumns === 2
                    ? 'grid-cols-2'
                    : legendGridColumns === 3
                      ? 'grid-cols-3'
                      : 'grid-cols-4'),
                legendClassName
              )}
            />
          )
        }
      />
    )
    const axisStyle: AxisLabelObject['style'] = {
      fontSize: '1.25rem',
      fontWeight: '600',
      fill: 'var(--tokens-chart-surface-axis-text)',
      textAnchor: 'middle'
    }
    // X-axis ticks use a slightly smaller font (11px vs 12px for Y-axis) because date
    // labels are denser and need the extra room to avoid overlap at typical chart widths.
    const xAxisTickStyle: React.CSSProperties = { fontSize: '11px' }
    const yAxisTickStyle: React.CSSProperties = { fontSize: '12px' }
    const xAxis = showXAxis ? (
      <XAxis
        dataKey="key"
        tickLine={true}
        axisLine={true}
        tickMargin={8}
        tickFormatter={xAxisTickFormatter}
        interval={xAxisInterval}
        ticks={xAxisTickKeys}
        padding={xAxisPadding}
        orientation={'bottom'}
        height={xAxisLabel ? 50 : 12}
        label={
          xAxisLabel
            ? typeof xAxisLabel === 'string' || typeof xAxisLabel === 'number'
              ? ensureValue<AxisLabelObject>({
                  value: xAxisLabel,
                  position: 'insideBottom',
                  style: axisStyle
                })
              : xAxisLabel // ReactElement - pass directly
            : undefined
        }
        stroke="var(--tokens-base-border)"
        tick={{ fill: 'var(--text-muted)' }}
        style={xAxisTickStyle}
      />
    ) : undefined
    const getAreaChartYDomainPaddingFactor = () => {
      switch (configuration.curveType) {
        case 'natural':
          return 1.2 //natural curves can dip above the max value, so we add this factor to try to ensure the curve will not get cut off.
        default:
          return 1
      }
    }
    const yAxisOrientation = 'left' as const
    const yAxisDomain: AxisDomain | undefined =
      type === 'area'
        ? [
            'auto',
            (dataMax: number): number => {
              const upper = dataMax * getAreaChartYDomainPaddingFactor()
              return upper
            }
          ]
        : undefined
    const yAxisLine = showYAxis
    const yAxisTickLine = showYAxis
    const yAxisLabelFinal = yAxisLabel
      ? typeof yAxisLabel === 'string' || typeof yAxisLabel === 'number'
        ? ensureValue<AxisLabelObject>({
            value: yAxisLabel,
            angle: -90,
            position: 'insideLeft',
            style: axisStyle
          })
        : yAxisLabel // ReactElement - pass directly
      : undefined
    const yAxis = showYAxis ? (
      <YAxis
        tickLine={yAxisTickLine}
        axisLine={yAxisLine}
        tickCount={yAxisMaxTicks}
        tickFormatter={yAxisTickFormatter}
        orientation={yAxisOrientation}
        domain={yAxisDomain}
        label={yAxisLabelFinal}
        stroke="var(--tokens-base-border)"
        tick={{ fill: 'var(--text-muted)' }}
        style={yAxisTickStyle}
      />
    ) : (
      <YAxis
        tickLine={yAxisTickLine}
        axisLine={yAxisLine}
        tickCount={yAxisMaxTicks}
        tickFormatter={yAxisTickFormatter}
        orientation={yAxisOrientation}
        domain={yAxisDomain}
        width={0} // If Y axis is hidden, set width to 0 to avoid extra space. Passing undefined directly seems to cause bugs even though width is supposed to be optional, so we must have this separate ternary to hide the axis while still using it for the domain control
      />
    )
    const tooltip = (
      <ChartTooltip
        cursor={false}
        allowEscapeViewBox={{ x: false, y: true }}
        wrapperStyle={{ pointerEvents: 'none' }}
        content={
          <CustomTooltipContent
            tooltipZeroHandling={tooltipZeroHandling}
            unit={yAxisUnit}
            unitNamespace={tooltipUnitNamespace}
            chartConfig={finalChartConfig}
            t={t}
          />
        }
      />
    )
    const grid = (
      <CartesianGrid vertical={false} stroke={gridStroke} strokeOpacity={1.0} />
    )
    const defs = (
      <defs>
        {renderSeries.map(seriesItem => {
          return (
            <linearGradient
              key={`gradient-${seriesItem.dataKey}`}
              id={`gradient-${seriesItem.dataKey}`}
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <stop
                offset="5%"
                stopColor={seriesItem.backgroundColor}
                stopOpacity={0.9}
              />
              <stop
                offset="95%"
                stopColor={seriesItem.backgroundColor}
                stopOpacity={0.2}
              />
            </linearGradient>
          )
        })}
      </defs>
    )
    const containerClassName = cn('w-full max-h-full flex-1', chartClassName)
    const outerWrapperClassName = cn(
      'w-full max-h-full flex flex-col gap-4 relative',
      { 'border rounded border-token-base-border p-6': isBoxed },
      className
    )
    // Render area chart
    if (type === 'area') {
      return (
        <div
          id={chartId}
          data-testid={
            testId ?? TestSelectors.components.ChartSelectors.container
          }
          data-testid-key={testIdKey}
          className={outerWrapperClassName}
        >
          <ChartContainer
            config={finalChartConfig}
            className={containerClassName}
          >
            <AreaChart data={rechartData} margin={margin} accessibilityLayer>
              {defs}
              {grid}
              {xAxis}
              {yAxis}
              {tooltip}
              {renderSeries.map(seriesItem => {
                return (
                  <Area
                    key={seriesItem.dataKey}
                    dataKey={seriesItem.dataKey}
                    type={configuration.curveType} // "step" | "linear" | "natural" | "basis" | "basisClosed" | "basisOpen" | "bumpX" | "bumpY" | "bump" | "linearClosed" | "monotoneX" | "monotoneY" | "monotone" | "stepBefore" | "stepAfter" | CurveFactory
                    fill={`url(#gradient-${seriesItem.dataKey})`}
                    stroke={seriesItem.color}
                    strokeWidth={1}
                    fillOpacity={0.8}
                    stackId={seriesItem.stackId}
                    isAnimationActive={isAnimationActive}
                  />
                )
              })}
              {legend}
            </AreaChart>
          </ChartContainer>
        </div>
      )
    }

    // Render bar chart (both 'bar' and 'stacked_bar' types)
    return (
      <div
        id={chartId}
        data-testid={
          testId ?? TestSelectors.components.ChartSelectors.container
        }
        data-testid-key={testIdKey}
        className={outerWrapperClassName}
      >
        <ChartContainer
          config={finalChartConfig}
          className={containerClassName}
        >
          <BarChart data={rechartData} margin={margin} accessibilityLayer>
            {defs}
            {grid}
            {xAxis}
            {yAxis}
            {tooltip}
            {renderSeries.map(seriesItem => (
              <Bar
                key={seriesItem.dataKey}
                dataKey={seriesItem.dataKey}
                fill={`url(#gradient-${seriesItem.dataKey})`}
                stroke={seriesItem.color}
                strokeWidth={1}
                stackId={seriesItem.stackId}
                isAnimationActive={isAnimationActive}
                shape={<CustomBarShape />}
              />
            ))}
            {legend}
          </BarChart>
        </ChartContainer>
      </div>
    )
  }
)
