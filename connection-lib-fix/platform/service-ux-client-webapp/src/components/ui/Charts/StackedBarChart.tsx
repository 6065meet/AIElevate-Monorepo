import { useNavigate } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useId, useMemo, useState } from 'react'
import {
  Bar,
  Cell,
  Legend,
  BarChart as RechartsBarChart,
  XAxis,
  YAxis
} from 'recharts'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { cn } from '@/src/libs/utils'
import { type ChartConfig, ChartContainer, ChartTooltip } from '../chart'
import { ChartLegend } from './ChartLegend'
import { ColoredChartTooltip } from './ColoredChartTooltip'
import {
  chartColors,
  getGradientCoordinates,
  grayChartBorderColor,
  grayChartColor,
  grayChartHoverColor
} from './chartColors'
import { createChartClickHandler } from './chartNavigationHandlers'
import type { ChartDataPoint } from './interfaces'
import { NoDataAvailable } from './NoDataAvailable'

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
}

type SegmentState = {
  dataKey: string
  index: number
} | null

const RESERVED_KEYS = ['key', 'tick'] as const

/**
 * Checks if a key is a data key (not a reserved key like 'key' or 'tick')
 */
const isDataKey = (key: string): boolean =>
  !(RESERVED_KEYS as readonly string[]).includes(key)

/**
 * Sanitizes a data key for use in gradient IDs by removing special characters
 */
const sanitizeKeyForGradientId = (key: string): string =>
  key.replace(/[^a-zA-Z0-9]/g, '_')

/**
 * Gets the color index for a denial code within the top 5
 */
const getColorIndex = (denialCode: string, top5Codes: string[]): number =>
  top5Codes.indexOf(denialCode) % chartColors.length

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
    enableClickNavigation = false
  }: StackedBarChartProps) => {
    const { t } = useTypedI18n()
    const navigate = useNavigate()
    const { dashboardStore } = useStores()
    const chartId = useId()
    const [hoveredSegment, setHoveredSegment] = useState<SegmentState>(null)
    const [tooltipData, setTooltipData] = useState<SegmentState>(null)

    // Create the click handler using the factory function
    const handleSegmentClick = useMemo(
      () => createChartClickHandler(navigate, dashboardStore),
      [navigate, dashboardStore]
    )

    if (!data || data.length === 0) {
      return (
        <NoDataAvailable
          testId={testId ? `${testId}-no-data` : undefined}
          className={className}
          t={t}
        />
      )
    }

    // Collect all data keys and calculate totals in a single pass
    const denialCodeTotals = new Map<string, number>()
    data.forEach(dataPoint => {
      Object.keys(dataPoint).forEach(key => {
        if (isDataKey(key)) {
          const value = dataPoint[key]
          if (typeof value === 'number') {
            denialCodeTotals.set(key, (denialCodeTotals.get(key) || 0) + value)
          }
        }
      })
    })

    // Determine top 5 denial codes (use provided or calculate from totals)
    const top5DenialCodes =
      top5DenialCodesProp && top5DenialCodesProp.length > 0
        ? top5DenialCodesProp
        : Array.from(denialCodeTotals.entries())
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5)
            .map(([code]) => code)

    const top5Set = new Set(top5DenialCodes)

    // Sort all keys by their total amount descending
    const sortedKeys = Array.from(denialCodeTotals.keys()).sort((a, b) => {
      const totalA = denialCodeTotals.get(a) || 0
      const totalB = denialCodeTotals.get(b) || 0
      return totalB - totalA
    })

    // Build chart configuration and color mappings
    const chartConfig: ChartConfig = {}
    const colorMap = new Map<string, string>()

    // Assign colors: top 5 get gradient colors, others get gray
    sortedKeys.forEach(code => {
      const isTop5 = top5Set.has(code)
      const color = isTop5
        ? chartColors[getColorIndex(code, top5DenialCodes)].line
        : grayChartColor

      colorMap.set(code, color)
      chartConfig[code] = { label: code, color }
    })

    // Transform data to have consistent key ordering for each payer
    const transformedData = data.map(dataPoint => {
      const { key, tick, ...values } = dataPoint
      const newDataPoint: ChartDataPoint = { key, tick }

      // Add all codes in sorted order, filling in 0 for missing ones
      sortedKeys.forEach(code => {
        const value = values[code]
        newDataPoint[code] = typeof value === 'number' ? value : 0
      })

      return newDataPoint
    })

    return (
      <div
        className={cn('w-full flex flex-col gap-4', className)}
        data-testid={testId}
        data-chart-id={chartId}
      >
        <ChartContainer config={chartConfig} className="h-[300px] w-full">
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
                  cursor={enableClickNavigation ? 'pointer' : 'default'}
                  onClick={
                    enableClickNavigation
                      ? (data, dataIndex: number) => {
                          const dataPoint = transformedData[dataIndex]
                          const payerName = dataPoint?.tick
                          if (payerName) {
                            handleSegmentClick({
                              denialCode: dataKey,
                              payer: payerName
                            })
                          }
                        }
                      : undefined
                  }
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
