import { observer } from 'mobx-react-lite'
import {
  Bar,
  Cell,
  Legend,
  BarChart as RechartsBarChart,
  XAxis,
  YAxis
} from 'recharts'
import { Skeleton } from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { cn } from '@/src/libs/utils'
import { ChartContainer, ChartTooltip } from '../chart'
import { ChartLegend } from './ChartLegend'
import { ColoredChartTooltip } from './ColoredChartTooltip'
import {
  chartColors,
  getGradientCoordinates,
  grayChartBorderColor,
  grayChartColor,
  grayChartHoverColor
} from './chartColors'
import type { ChartDataPoint } from './interfaces'
import { NoDataAvailable } from './NoDataAvailable'
import {
  getColorIndex,
  sanitizeKeyForGradientId,
  useStackedBarChartData
} from './useStackedBarChartData'

interface StackedBarChartProps {
  data: ChartDataPoint[]
  countData?: Map<string, Record<string, number>>
  top5DenialCodes?: string[]
  className?: string
  testId?: string
  /**
   * Enable clickable segments that navigate to claim-flow with denial code and payer filters
   * Defaults to false
   */
  enableClickNavigation?: boolean
  /**
   * When true, the chart is being rendered for printing
   * Defaults to false
   */
  isPrinting?: boolean
  /**
   * When true, shows a loading skeleton instead of the chart
   * Defaults to false
   */
  isLoading?: boolean
}

/**
 * Horizontal stacked bar chart component for denial codes by payer
 */
export const StackedBarChart = observer(
  ({
    data,
    countData,
    top5DenialCodes: top5DenialCodesProp,
    className,
    testId,
    enableClickNavigation = false,
    isPrinting = false,
    isLoading = false
  }: StackedBarChartProps) => {
    const { t } = useTypedI18n()

    const {
      chartId,
      chartRef,
      hasData,
      hoveredSegment,
      setHoveredSegment,
      tooltipData,
      setTooltipData,
      top5DenialCodes,
      top5Set,
      sortedKeys,
      chartConfig,
      colorMap,
      transformedData
    } = useStackedBarChartData(data, top5DenialCodesProp, enableClickNavigation)

    // Show loading skeleton
    if (isLoading) {
      return <Skeleton className={cn('h-[300px] w-full', className)} />
    }

    if (!hasData) {
      return (
        <NoDataAvailable
          testId={testId ? `${testId}-no-data` : undefined}
          className={className}
          t={t}
        />
      )
    }

    return (
      <div
        className={cn('w-full flex flex-col gap-4', className)}
        data-testid={testId}
        data-chart-id={chartId}
      >
        <ChartContainer
          ref={chartRef}
          config={chartConfig}
          className="h-[300px] w-full"
        >
          <RechartsBarChart
            data={transformedData}
            layout="vertical"
            margin={{ top: 10, right: 20, left: 10, bottom: 10 }}
            onMouseLeave={() => {
              // Clear tooltip and hover effects when mouse leaves the chart
              setTooltipData(null)
              setHoveredSegment(null)
            }}
          >
            <defs>
              {sortedKeys.map(dataKey => {
                if (!top5Set.has(dataKey)) return null // No gradient for gray segments

                const colorSet =
                  chartColors[getColorIndex(dataKey, top5DenialCodes)]
                const sanitizedKey = sanitizeKeyForGradientId(dataKey)
                const gradientCoords = getGradientCoordinates('horizontal')

                return (
                  <linearGradient
                    key={`gradient-${dataKey}`}
                    id={`gradient-${chartId}-${sanitizedKey}`}
                    {...gradientCoords}
                  >
                    <stop offset="0%" stopColor={colorSet.fillBottom} />
                    <stop offset="100%" stopColor={colorSet.fillTop} />
                  </linearGradient>
                )
              })}
            </defs>
            <XAxis
              type="number"
              tickFormatter={value =>
                t('common.currencyCompact', { amount: value })
              }
              style={{ fontSize: '12px' }}
              stroke="hsl(var(--muted-foreground))"
            />
            <YAxis
              dataKey="tick"
              type="category"
              width={100}
              style={{ fontSize: '13px', fontWeight: 500 }}
              stroke="hsl(var(--muted-foreground))"
            />
            <ChartTooltip
              cursor={false}
              wrapperStyle={{ pointerEvents: 'none', zIndex: 1 }}
              isAnimationActive={false}
              content={props => {
                if (
                  !props.active ||
                  !props.payload ||
                  props.payload.length === 0
                ) {
                  return null
                }

                // Use tooltipData if available, otherwise fall back to hoveredSegment
                const activeData = tooltipData || hoveredSegment

                // If we have a specific hovered segment, show only that one
                if (activeData) {
                  const activePayload = props.payload.find(
                    p => p.dataKey === activeData.dataKey
                  )

                  const denialCode = activeData.dataKey
                  const colorSet = colorMap.get(denialCode)
                  const payerLabel =
                    typeof props.label === 'string' ? props.label : ''
                  const count = countData?.get(payerLabel)?.[denialCode] ?? 0

                  // If no payload found, it means the value is 0 or missing
                  const value = activePayload?.value ?? 0

                  return (
                    <ColoredChartTooltip
                      active={props.active}
                      payload={
                        activePayload
                          ? [activePayload]
                          : [
                              {
                                dataKey: denialCode,
                                value: value,
                                name: denialCode,
                                color: colorSet || chartColors[0].line
                              }
                            ]
                      }
                      label={payerLabel}
                      color={colorSet || chartColors[0].line}
                      labelText={denialCode}
                      countData={{ [denialCode]: count }}
                      countLabel="common.numberOfClaims"
                    />
                  )
                }

                return null
              }}
            />
            {sortedKeys.map((dataKey, index) => {
              const isTop5 = top5Set.has(dataKey)
              const colorSet = isTop5
                ? chartColors[getColorIndex(dataKey, top5DenialCodes)]
                : undefined
              const sanitizedKey = sanitizeKeyForGradientId(dataKey)

              return (
                <Bar
                  key={dataKey}
                  dataKey={dataKey}
                  stackId="a"
                  radius={index === sortedKeys.length - 1 ? [0, 2, 2, 0] : 0}
                  maxBarSize={40}
                  strokeWidth={0}
                  isAnimationActive={!isPrinting}
                  cursor={enableClickNavigation ? 'pointer' : 'default'}
                >
                  {transformedData.map((entry, dataIndex) => {
                    const isHovered =
                      hoveredSegment?.dataKey === dataKey &&
                      hoveredSegment?.index === dataIndex

                    const fillColor = isHovered
                      ? (colorSet?.line ?? grayChartHoverColor)
                      : isTop5
                        ? `url(#gradient-${chartId}-${sanitizedKey})`
                        : grayChartColor

                    const strokeColor = isTop5
                      ? (colorSet?.line ?? chartColors[0].line)
                      : grayChartBorderColor

                    return (
                      <Cell
                        key={`cell-${entry.key}-${dataIndex}`}
                        data-cell-info={JSON.stringify({
                          payer: entry.tick,
                          denialCode: dataKey
                        })}
                        fill={fillColor}
                        stroke={strokeColor}
                        strokeWidth={1}
                        style={{
                          cursor: enableClickNavigation ? 'pointer' : 'default'
                        }}
                        onMouseEnter={() => {
                          const newData = { dataKey, index: dataIndex }
                          setHoveredSegment(newData)
                          setTooltipData(newData)
                        }}
                        onMouseLeave={() => {
                          setTooltipData(null)
                          setHoveredSegment(null)
                        }}
                      />
                    )
                  })}
                </Bar>
              )
            })}
            <Legend
              verticalAlign="bottom"
              content={() => (
                <ChartLegend dataKeys={top5DenialCodes} colorMap={colorMap} />
              )}
            />
          </RechartsBarChart>
        </ChartContainer>
      </div>
    )
  }
)
