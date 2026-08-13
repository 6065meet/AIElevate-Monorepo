import { useNavigate } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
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
import { chartColors } from '@/src/libs/charts/chartColors'
import { cn } from '@/src/libs/utils'
import { type ChartConfig, ChartContainer, ChartTooltip } from '../chart'
import { ChartLegend } from './ChartLegend'
import { getGradientCoordinates } from './chartColors'
import {
  calculateBucketDateRange,
  createChartClickHandler
} from './chartNavigationHandlers'
import { DeniedClaimsExpandedChartTooltip } from './DeniedClaimsExpandedChartTooltip'
import type { ChartDataPoint } from './interfaces'
import { NoDataAvailable } from './NoDataAvailable'

type ExtendedChartDataPoint = ChartDataPoint & {
  bucketLabelStartDate?: string
  bucketLabelEndDate?: string
}

interface DeniedClaimsExpandedChartProps {
  data: ExtendedChartDataPoint[]
  countData?: Map<string, Record<string, number>>
  /** Pre-computed tick→key map from the store (avoids per-render derivation) */
  labelToKeyMap: Map<string, string>
  /**
   * Pre-computed payer→color map from the store.
   * Map insertion order determines bar rendering order.
   */
  colorMap: Map<string, string>
  className?: string
  testId?: string
  testIdKey?: string
  isPrinting?: boolean
  /**
   * When true, shows a loading skeleton instead of the chart.
   * Defaults to false.
   */
  isLoading?: boolean
}

/**
 * Vertical grouped bar chart for denied claims by top 5 payers over time.
 * Displays dates on the X-axis with grouped bars for each payer.
 * Zero-value buckets render a minimum-height stub so all time ranges are visible.
 */
export const DeniedClaimsExpandedChart = observer(
  ({
    data,
    countData,
    labelToKeyMap,
    colorMap,
    className,
    testId,
    testIdKey,
    isPrinting = false,
    isLoading = false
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
    const tooltipTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

    const handleBarClick = useMemo(
      () => createChartClickHandler(navigate, undefined, rbacStore),
      [navigate, rbacStore]
    )

    // Clear any pending tooltip-hide timer on unmount to prevent stale state updates.
    useEffect(() => {
      return () => {
        if (tooltipTimerRef.current) clearTimeout(tooltipTimerRef.current)
      }
    }, [])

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

    if (!data || data.length === 0) {
      return <NoDataAvailable className={className} t={t} />
    }

    // Derive ordered data keys and chartConfig from the store-provided colorMap.
    // Map insertion order is preserved, so bar rendering order matches the legend.
    const chartConfig: ChartConfig = {}
    const dataKeys: string[] = []
    colorMap.forEach((color, key) => {
      dataKeys.push(key)
      chartConfig[key] = { label: key, color }
    })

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
              // Brief delay avoids tooltip flicker on fast mouse movements between bars.
              if (tooltipTimerRef.current) clearTimeout(tooltipTimerRef.current)
              tooltipTimerRef.current = setTimeout(
                () => setTooltipData(null),
                100
              )
            }}
          >
            <defs>
              {dataKeys.map((dataKey, index) => {
                const colorSet = chartColors[index % chartColors.length]
                const gradientCoords = getGradientCoordinates('vertical')
                return (
                  <linearGradient
                    key={`gradient-${dataKey}-${index}`}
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
              style={{ fontSize: isPrinting ? '9px' : '11px' }}
              stroke="var(--tokens-base-border)"
              tick={{ fill: 'var(--text-muted)' }}
              interval={0}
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
                  : props => (
                      <DeniedClaimsExpandedChartTooltip
                        active={props.active}
                        payload={props.payload ?? []}
                        label={
                          typeof props.label === 'string' ? props.label : ''
                        }
                        activeData={tooltipData || hoveredBar}
                        labelToKeyMap={labelToKeyMap}
                        countData={countData}
                        colorMap={colorMap}
                      />
                    )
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
                  minPointSize={4}
                  style={{ cursor: isPrinting ? 'default' : 'pointer' }}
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
                          isPrinting ? undefined : () => setHoveredBar(null)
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
