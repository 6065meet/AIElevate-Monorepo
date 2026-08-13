import { observer } from 'mobx-react-lite'
import { useId, useState } from 'react'
import {
  Bar,
  Cell,
  Legend,
  BarChart as RechartsBarChart,
  XAxis,
  YAxis
} from 'recharts'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { cn } from '@/src/libs/utils'
import { type ChartConfig, ChartContainer, ChartTooltip } from '../chart'
import { ChartLegend } from './ChartLegend'
import { ColoredChartTooltip } from './ColoredChartTooltip'
import { chartColors, getGradientCoordinates } from './chartColors'
import type { ChartDataPoint } from './interfaces'
import { NoDataAvailable } from './NoDataAvailable'

interface StackedBarChartProps {
  data: ChartDataPoint[]
  countData?: Map<string, Record<string, number>>
  className?: string
  testId?: string
}

/**
 * Horizontal stacked bar chart component for denial codes by payer
 */
export const StackedBarChart = observer(
  ({ data, countData, className, testId }: StackedBarChartProps) => {
    const { t } = useTypedI18n()
    const chartId = useId()
    const [hoveredSegment, setHoveredSegment] = useState<{
      dataKey: string
      index: number
    } | null>(null)
    const [tooltipData, setTooltipData] = useState<{
      dataKey: string
      index: number
    } | null>(null)

    if (!data || data.length === 0) {
      return (
        <NoDataAvailable
          testId={testId ? `${testId}-no-data` : undefined}
          className={className}
          t={t}
        />
      )
    }

    const chartConfig: ChartConfig = {}
    const dataKeys: string[] = []
    const colorMap = new Map<string, string>()

    // Collect all unique data keys (denial codes) from all data points (payers)
    if (data.length > 0) {
      const allKeys = new Set<string>()
      data.forEach(dataPoint => {
        Object.keys(dataPoint).forEach(key => {
          if (key !== 'key' && key !== 'tick') {
            allKeys.add(key)
          }
        })
      })

      // Convert Set to Array and sort alphabetically for consistent ordering
      const keysArray = Array.from(allKeys).sort()

      // Assign colors sequentially based on sorted index
      keysArray.forEach((key, index) => {
        dataKeys.push(key)
        const colorIndex = index % chartColors.length
        const colorSet = chartColors[colorIndex]
        colorMap.set(key, colorSet.line)
        chartConfig[key] = {
          label: key,
          color: colorSet.line
        }
      })
    }

    return (
      <div
        className={cn('w-full flex flex-col gap-4', className)}
        data-testid={testId}
        data-chart-id={chartId}
      >
        <ChartContainer config={chartConfig} className="h-[300px] w-full">
          <RechartsBarChart
            data={data}
            layout="vertical"
            margin={{ top: 10, right: 20, left: 10, bottom: 10 }}
            onMouseLeave={() => {
              setHoveredSegment(null)
              // Keep tooltip data for a brief moment to avoid flicker
              setTimeout(() => setTooltipData(null), 100)
            }}
          >
            <defs>
              {dataKeys.map((dataKey, index) => {
                const colorIndex = index % chartColors.length
                const colorSet = chartColors[colorIndex]
                const gradientCoords = getGradientCoordinates('horizontal')
                return (
                  <linearGradient
                    key={`gradient-${dataKey}`}
                    id={`gradient-${chartId}-${dataKey}`}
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

                  const denialCode = activeData.dataKey as string
                  const colorSet = colorMap.get(denialCode)
                  const payerLabel = props.label
                  const count =
                    countData?.get(payerLabel as string)?.[denialCode] ?? 0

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
            {dataKeys.map((dataKey, index) => {
              const colorIndex = index % chartColors.length
              const colorSet = chartColors[colorIndex]
              return (
                <Bar
                  key={dataKey}
                  dataKey={dataKey}
                  stackId="a"
                  radius={index === dataKeys.length - 1 ? [0, 2, 2, 0] : 0}
                  maxBarSize={40}
                  strokeWidth={0}
                  style={{ cursor: 'default' }} // Change to 'pointer' once clickable
                >
                  {data.map((entry, dataIndex) => {
                    const isHovered =
                      hoveredSegment?.dataKey === dataKey &&
                      hoveredSegment?.index === dataIndex

                    return (
                      <Cell
                        key={`cell-${entry.key}-${dataIndex}`}
                        fill={
                          isHovered
                            ? colorSet.line
                            : `url(#gradient-${chartId}-${dataKey})`
                        }
                        stroke={colorSet.line}
                        strokeWidth={1}
                        onMouseEnter={() => {
                          const newData = { dataKey, index: dataIndex }
                          setHoveredSegment(newData)
                          setTooltipData(newData)
                        }}
                        onMouseLeave={() => {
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
                <ChartLegend dataKeys={dataKeys} colorMap={colorMap} />
              )}
            />
          </RechartsBarChart>
        </ChartContainer>
      </div>
    )
  }
)
