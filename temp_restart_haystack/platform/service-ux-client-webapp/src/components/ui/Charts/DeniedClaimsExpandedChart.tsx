import { useNavigate } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useId, useMemo, useState } from 'react'
import {
  Bar,
  CartesianGrid,
  Cell,
  Legend,
  BarChart as RechartsBarChart,
  XAxis,
  YAxis
} from 'recharts'
import { TestSelectors } from '@/library-common-resources/testing'
import { Skeleton } from '@/service-design-system'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { cn } from '@/src/libs/utils'
import { type ChartConfig, ChartContainer, ChartTooltip } from '../chart'
import { ChartLegend } from './ChartLegend'
import { ColoredChartTooltip } from './ColoredChartTooltip'
import { chartColors, getGradientCoordinates } from './chartColors'
import {
  calculateBucketDateRange,
  createChartClickHandler
} from './chartNavigationHandlers'
import { isDataKey } from './chartUtils'
import type { ChartDataPoint } from './interfaces'
import { NoDataAvailable } from './NoDataAvailable'

type ExtendedChartDataPoint = ChartDataPoint & {
  bucketLabelStartDate?: string
  bucketLabelEndDate?: string
}

interface DeniedClaimsExpandedChartProps {
  data: ExtendedChartDataPoint[]
  countData?: Map<string, Record<string, number>>
  className?: string
  testId?: string
  testIdKey?: string
  isPrinting?: boolean
  /**
   * When true, shows a loading skeleton instead of the chart
   * Defaults to false
   */
  isLoading?: boolean
  /**
   * Top 5 payers ordered by total amount for consistent color assignment
   * If not provided, payers will be sorted alphabetically
   */
  top5Payers?: string[]
}

/**
 * Vertical grouped bar chart for denied claims by top 5 payers over time
 * Displays dates on the X-axis with grouped bars for each payer
 */
export const DeniedClaimsExpandedChart = observer(
  ({
    data,
    countData,
    className,
    testId,
    testIdKey,
    isPrinting = false,
    isLoading = false,
    top5Payers: top5PayersProp
  }: DeniedClaimsExpandedChartProps) => {
    const { t } = useTypedI18n()
    const navigate = useNavigate()
    const { rbacStore } = useStores()
    const chartId = useId()
    const [hoveredBar, setHoveredBar] = useState<{
      dataKey: string
      index: number
    } | null>(null)
    const [tooltipData, setTooltipData] = useState<{
      dataKey: string
      index: number
    } | null>(null)

    // Create the click handler using the factory function
    const handleBarClick = useMemo(
      () => createChartClickHandler(navigate, undefined, rbacStore),
      [navigate, rbacStore]
    )

    // Create a mapping from formatted label (tick) to original key for countData lookups
    const labelToKeyMap = useMemo(() => {
      const map = new Map<string, string>()
      data.forEach(point => {
        map.set(point.tick, point.key)
      })
      return map
    }, [data])

    // Show loading skeleton
    if (isLoading) {
      return (
        <Skeleton
          className={cn(
            isPrinting ? 'h-[450px]' : 'h-[300px]',
            'w-full',
            className
          )}
        />
      )
    }

    const chartConfig: ChartConfig = {}
    const dataKeys: string[] = []
    const colorMap = new Map<string, string>()

    if (data && data.length > 0) {
      const firstPoint = data[0]
      const allKeys = Object.keys(firstPoint).filter(isDataKey)

      // Use top5Payers if provided, otherwise sort alphabetically
      const sortedKeys =
        top5PayersProp && top5PayersProp.length > 0
          ? top5PayersProp.filter(payer => allKeys.includes(payer))
          : allKeys.sort((a, b) => a.localeCompare(b))

      sortedKeys.forEach((key, index) => {
        dataKeys.push(key)
        const colorSet = chartColors[index % chartColors.length]
        colorMap.set(key, colorSet.line)
        chartConfig[key] = {
          label: key,
          color: colorSet.line
        }
      })
    }

    if (!data || data.length === 0) {
      return <NoDataAvailable className={className} t={t} />
    }

    return (
      <div
        className={cn('w-full', className)}
        data-testid={
          testId ??
          TestSelectors.webapp.DeniedClaimsExpandedChartSelectors.container
        }
        data-testid-key={testIdKey}
        data-chart-id={chartId}
      >
        <ChartContainer
          config={chartConfig}
          className={cn(
            isPrinting ? 'h-[450px] mb-[24px]' : 'h-[300px]',
            'w-full'
          )}
        >
          <RechartsBarChart
            data={data}
            margin={{ top: 10, right: 10, left: 10, bottom: 10 }}
            onMouseLeave={() => {
              if (isPrinting) return
              setHoveredBar(null)
              // Keep tooltip data for a brief moment to avoid flicker
              setTimeout(() => setTooltipData(null), 100)
            }}
          >
            <defs>
              {dataKeys.map((dataKey, index) => {
                const colorSet = chartColors[index % chartColors.length]
                const gradientCoords = getGradientCoordinates('vertical')
                return (
                  <linearGradient
                    key={`gradient-${dataKey}-${
                      // biome-ignore lint/suspicious/noArrayIndexKey: index is acceptable here since dataKeys are static
                      index
                    }`}
                    id={`gradient-${chartId}-${index}`}
                    {...gradientCoords}
                  >
                    <stop offset="0%" stopColor={colorSet.fillTop} />
                    <stop offset="100%" stopColor={colorSet.fillBottom} />
                  </linearGradient>
                )
              })}
            </defs>
            <CartesianGrid
              vertical={false}
              stroke="hsl(var(--border))"
              strokeOpacity={1.0}
            />
            <XAxis
              dataKey="tick"
              style={{ fontSize: '12px' }}
              stroke="var(--tokens-base-border)"
              tick={{ fill: 'var(--text-muted)' }}
            />
            <YAxis
              tickFormatter={value =>
                t('common.currencyCompact', { amount: value })
              }
              style={{ fontSize: '12px' }}
              stroke="var(--tokens-base-border)"
              tick={{ fill: 'var(--text-muted)' }}
            />
            <ChartTooltip
              content={
                isPrinting
                  ? () => null
                  : props => {
                      if (
                        !props.active ||
                        !props.payload ||
                        props.payload.length === 0
                      ) {
                        return null
                      }

                      // Use tooltipData if available, otherwise fall back to hoveredBar
                      const activeData = tooltipData || hoveredBar

                      // If we have a specific hovered bar segment, show only that one
                      if (activeData) {
                        const activePayload = props.payload.find(
                          p => p.dataKey === activeData.dataKey
                        )

                        const payerName = activeData.dataKey
                        const colorSet = colorMap.get(payerName)
                        const dateLabel =
                          typeof props.label === 'string' ? props.label : ''
                        // Map the formatted label back to the original key for countData lookup
                        const originalKey =
                          labelToKeyMap.get(dateLabel) || dateLabel
                        const count =
                          countData?.get(originalKey)?.[payerName] ?? 0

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
                                      dataKey: payerName,
                                      value: value,
                                      name: payerName,
                                      color: colorSet || chartColors[0].line
                                    }
                                  ]
                            }
                            label={dateLabel}
                            color={colorSet || chartColors[0].line}
                            labelText={payerName}
                            countData={{ [payerName]: count }}
                            countLabel="common.deniedClaims"
                          />
                        )
                      }

                      return null
                    }
              }
            />
            {!isPrinting && (
              <Legend
                verticalAlign="bottom"
                content={() => (
                  <ChartLegend dataKeys={dataKeys} colorMap={colorMap} />
                )}
              />
            )}
            {dataKeys.map((dataKey, keyIndex) => {
              const colorSet = chartColors[keyIndex % chartColors.length]
              return (
                <Bar
                  key={dataKey}
                  dataKey={dataKey}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={60}
                  strokeWidth={0}
                  isAnimationActive={!isPrinting}
                  style={{
                    cursor: isPrinting ? 'default' : 'pointer'
                  }}
                  onMouseEnter={isPrinting ? undefined : () => {}}
                  onMouseLeave={isPrinting ? undefined : () => {}}
                  onClick={isPrinting ? undefined : () => {}}
                >
                  {data.map((entry, dataIndex) => {
                    const isHovered =
                      !isPrinting &&
                      hoveredBar?.dataKey === dataKey &&
                      hoveredBar?.index === dataIndex

                    return (
                      <Cell
                        key={`cell-${entry.key}-${dataIndex}`}
                        fill={
                          isHovered
                            ? colorSet.line
                            : `url(#gradient-${chartId}-${keyIndex})`
                        }
                        stroke={colorSet.line}
                        strokeWidth={1}
                        onMouseEnter={
                          isPrinting
                            ? undefined
                            : () => {
                                const newData = { dataKey, index: dataIndex }
                                setHoveredBar(newData)
                                setTooltipData(newData)
                              }
                        }
                        onMouseLeave={
                          isPrinting
                            ? undefined
                            : () => {
                                setHoveredBar(null)
                              }
                        }
                        onClick={
                          isPrinting
                            ? undefined
                            : () => {
                                const dateRange = calculateBucketDateRange(
                                  data,
                                  dataIndex
                                )
                                handleBarClick({
                                  payer: dataKey,
                                  startDate: dateRange.startDate,
                                  endDate: dateRange.endDate
                                })
                              }
                        }
                      />
                    )
                  })}
                </Bar>
              )
            })}
          </RechartsBarChart>
        </ChartContainer>
      </div>
    )
  }
)
