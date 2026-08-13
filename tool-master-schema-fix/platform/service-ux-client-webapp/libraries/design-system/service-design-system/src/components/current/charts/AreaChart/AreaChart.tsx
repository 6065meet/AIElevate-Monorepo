import {
  Area,
  CartesianGrid,
  AreaChart as RechartAreaChart,
  XAxis,
  YAxis // YAxis component for vertical axis support
} from 'recharts'
import type { CurveType } from 'recharts/types/shape/Curve'
import {
  type ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent
} from '@/service-design-system/components/ui/chart'
import { deepMerge } from '@/service-design-system/lib/deepMerge'
import { cn } from '@/service-design-system/lib/utils'
import { ChartSelectors } from '@/service-design-system/selectors/components'

interface AreaProps {
  dataKey: string
  type?: CurveType
  fill?: string
  fillOpacity?: string | number
  stroke?: string
  strokeWidth?: number
  stackId?: string | number
  label?: string
}

export interface AreaChartProps
  extends Omit<
    React.ComponentPropsWithoutRef<typeof ChartContainer>,
    'config' | 'children'
  > {
  data: any[]
  chartConfig?: ChartConfig
  gridConfig?: React.ComponentPropsWithoutRef<typeof CartesianGrid>
  areaChart?: Omit<
    React.ComponentPropsWithoutRef<typeof RechartAreaChart>,
    'data'
  >
  xAxis?: React.ComponentPropsWithoutRef<typeof XAxis>
  // YAxis configuration. Set { hide: true } to hide the Y-axis.
  // Use custom props like tickCount, domain, tickFormatter, etc. for customization
  yAxis?: React.ComponentPropsWithoutRef<typeof YAxis>
  // Controls visibility of the X axis. Defaults to true.
  showXAxis?: boolean
  // Controls visibility of the Y axis.
  // If undefined, automatically shows Y-axis when custom yAxis configuration is provided.
  showYAxis?: boolean
  upperLabel: string
  lowerLabel?: string
  showLegend?: boolean
  legendAlign?: 'left' | 'center' | 'right'
  legendVerticalAlign?: 'top' | 'middle' | 'bottom'
  isLegendReversed?: boolean
  legendClassName?: string // Additional class names for the legend
  legendSwatchClassName?: string // Class names for the legend swatch
  isAnimationActive?: boolean //  Controls whether animations are active for the chart
}

const DEFAULTS = {
  gridConfig: {
    vertical: false
  } as React.ComponentPropsWithoutRef<typeof CartesianGrid>,
  areaChart: {
    accessibilityLayer: true,
    margin: {
      left: 12,
      right: 12
    }
  } as Omit<React.ComponentPropsWithoutRef<typeof RechartAreaChart>, 'data'>,
  xAxis: {
    dataKey: 'key',
    tickLine: false,
    axisLine: false,
    tickMargin: 8,
    label: {
      position: 'bottom',
      style: {
        textAnchor: 'middle',
        fill: 'currentColor',
        fontSize: '0.875rem'
      }
    },
    tickFormatter: (value: any) => value.slice(0, 3)
  } as React.ComponentPropsWithoutRef<typeof XAxis>,
  // Default YAxis configuration with minimal styling
  yAxis: {
    tickCount: 5,
    tick: {
      angle: -90
    },
    label: {
      position: 'insideLeft',
      angle: -90,
      dx: 20, // Add positive dx to move label right (closer to the axis)
      style: {
        textAnchor: 'middle',
        fill: 'currentColor'
      }
    },
    // Custom Y-axis style
    stroke: 'var(--primary)',
    strokeWidth: 2
  } as React.ComponentPropsWithoutRef<typeof YAxis>,
  area: {
    type: 'natural',
    fillOpacity: 0.4,
    stackId: 'a'
  } as AreaProps,
  isLegendReversed: false,
  legendAlign: 'center',
  legendVerticalAlign: 'bottom',
  showLegend: undefined, // Default to undefined, will be determined based on series count
  legendClassName: undefined, // Additional class names for the legend come from props and are merged in
  legendSwatchClassName: undefined, // Class names for the legend swatch
  isAnimationActive: true // Default to true for animations
} as const

export function AreaChart({
  data,
  upperLabel,
  lowerLabel,
  chartConfig,
  gridConfig,
  xAxis,
  yAxis,
  showXAxis = true,
  // If showYAxis is undefined, set it to true if yAxis was defined (custom configuration provided), false otherwise
  showYAxis = yAxis !== undefined,
  areaChart,
  showLegend = DEFAULTS.showLegend,
  legendAlign = DEFAULTS.legendAlign,
  legendVerticalAlign = DEFAULTS.legendVerticalAlign,
  isLegendReversed = DEFAULTS.isLegendReversed,
  legendClassName = DEFAULTS.legendClassName,
  legendSwatchClassName = DEFAULTS.legendSwatchClassName,
  isAnimationActive = DEFAULTS.isAnimationActive,
  ...props
}: AreaChartProps) {
  const series = [{ dataKey: 'upper', isAnimationActive }]
  if (lowerLabel !== undefined) {
    series.push({ dataKey: 'lower', isAnimationActive })
  }
  const finalShowLegend =
    showLegend === undefined ? series.length > 1 : showLegend
  const areas = series.map((area, index) => {
    const n = index + 1
    const finalArea =
      area === undefined ? DEFAULTS.area : deepMerge([DEFAULTS.area, area])
    if (finalArea.fill === undefined)
      finalArea.fill = `url(#area-chart-fill-${n})`
    if (finalArea.stroke === undefined)
      finalArea.stroke = `hsl(var(--chart-series-${n}-stroke))`
    return finalArea
  })
  const finalGridConfig =
    gridConfig === undefined
      ? DEFAULTS.gridConfig
      : deepMerge([DEFAULTS.gridConfig, gridConfig])
  const finalChartConfig =
    chartConfig ||
    ({
      upper: {
        label: upperLabel,
        color: areas[0].stroke
      }
    } as ChartConfig)
  if (lowerLabel !== undefined) {
    finalChartConfig.lower = {
      label: lowerLabel,
      color: areas[1].stroke
    }
  }
  const finalAreaChart =
    areaChart === undefined
      ? DEFAULTS.areaChart
      : deepMerge([DEFAULTS.areaChart, areaChart])
  const finalXAxis = showXAxis
    ? xAxis === undefined
      ? DEFAULTS.xAxis
      : deepMerge([DEFAULTS.xAxis, xAxis])
    : undefined
  const finalYAxis = showYAxis
    ? yAxis === undefined
      ? DEFAULTS.yAxis
      : deepMerge([DEFAULTS.yAxis, yAxis])
    : undefined

  // Check if x-axis has a label
  const hasXAxisLabel = showXAxis && finalXAxis?.label !== undefined
  return (
    <ChartContainer
      data-testid={ChartSelectors.container}
      config={finalChartConfig}
      {...props}
    >
      <RechartAreaChart data={data} {...finalAreaChart}>
        <CartesianGrid {...finalGridConfig} />

        <defs>
          {/* Area fill gradients */}
          <linearGradient id="area-chart-fill-1" x1="0" y1="0" x2="0" y2="1">
            <stop
              offset="5%"
              stopColor="hsl(var(--chart-series-1-fill))"
              stopOpacity={0.8}
            />
            <stop
              offset="95%"
              stopColor="hsl(var(--chart-series-1-fill))"
              stopOpacity={0.1}
            />
          </linearGradient>
          <linearGradient id="area-chart-fill-2" x1="0" y1="0" x2="0" y2="1">
            <stop
              offset="5%"
              stopColor="hsl(var(--chart-series-2-fill))"
              stopOpacity={0.8}
            />
            <stop
              offset="95%"
              stopColor="hsl(var(--chart-series-2-fill))"
              stopOpacity={0.1}
            />
          </linearGradient>
          <linearGradient id="area-chart-fill-3" x1="0" y1="0" x2="0" y2="1">
            <stop
              offset="5%"
              stopColor="hsl(var(--chart-series-3-fill))"
              stopOpacity={0.8}
            />
            <stop
              offset="95%"
              stopColor="hsl(var(--chart-series-3-fill))"
              stopOpacity={0.1}
            />
          </linearGradient>

          {/* Axis gradients */}
          <linearGradient id="axis-gradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#00B1E5" />
            <stop offset="100%" stopColor="#FF9016" />
          </linearGradient>
        </defs>

        {showXAxis && <XAxis {...finalXAxis} />}
        {showYAxis && <YAxis {...finalYAxis} />}
        <ChartTooltip
          cursor={false}
          content={<ChartTooltipContent indicator="line" />}
        />
        {[...areas].reverse().map(area => {
          return <Area key={area.dataKey} {...area} />
        })}
        {finalShowLegend && (
          <ChartLegend
            align={legendAlign}
            verticalAlign={legendVerticalAlign}
            content={
              <ChartLegendContent
                swatchClassName={legendSwatchClassName}
                className={cn(
                  {
                    'flex-row-reverse': isLegendReversed,
                    'mt-3': hasXAxisLabel && legendVerticalAlign === 'bottom',
                    'justify-end':
                      (isLegendReversed && legendAlign === 'left') ||
                      (!isLegendReversed && legendAlign === 'right'),
                    'justify-start':
                      (isLegendReversed && legendAlign === 'right') ||
                      (!isLegendReversed && legendAlign === 'left')
                  },
                  legendClassName
                )}
              />
            }
          />
        )}
      </RechartAreaChart>
    </ChartContainer>
  )
}
