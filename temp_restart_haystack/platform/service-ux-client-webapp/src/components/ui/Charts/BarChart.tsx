import { useNavigate } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useId, useMemo, useState } from 'react'
import {
  Bar,
  CartesianGrid,
  Cell,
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
import { ColoredChartTooltip } from './ColoredChartTooltip'
import { chartColors, getGradientCoordinates } from './chartColors'
import { createChartClickHandler } from './chartNavigationHandlers'
import { isDataKey } from './chartUtils'
import type { ChartDataPoint } from './interfaces'
import { NoDataAvailable } from './NoDataAvailable'

interface BarChartProps {
  data: ChartDataPoint[]
  countData?: Record<string, number>
  className?: string
  testId?: string
  testIdKey?: string
  /**
   * Enable clickable bars that navigate to claim-flow with denial code filter
   * Defaults to false
   */
  enableClickNavigation?: boolean
  /**
   * When true, all bars will use a single color (for printing)
   * Defaults to false
   */
  useSingleColor?: boolean
  /**
   * When true, the chart is being rendered for printing
   * Defaults to false
   */
  isPrinting?: boolean
  /**
   * Chart orientation: 'vertical' for standard bar chart, 'horizontal' for horizontal bars
   * Defaults to 'vertical'
   */
  orientation?: 'vertical' | 'horizontal'
  /**
   * When true, shows a loading skeleton instead of the chart
   * Defaults to false
   */
  isLoading?: boolean
}

/**
 * Horizontal bar chart component for dashboard widgets
 */
export const BarChart = observer(
  ({
    data,
    countData,
    className,
    testId,
    testIdKey,
    enableClickNavigation = false,
    useSingleColor = false,
    isPrinting = false,
    orientation = 'vertical',
    isLoading = false
  }: BarChartProps) => {
    const { t } = useTypedI18n()
    const navigate = useNavigate()
    const { dashboardStore, rbacStore } = useStores()
    const chartId = useId()
    const [hoveredBar, setHoveredBar] = useState<string | null>(null)

    // Create the click handler using the factory function
    const handleBarClick = useMemo(
      () => createChartClickHandler(navigate, dashboardStore, rbacStore),
      [navigate, dashboardStore, rbacStore]
    )

    // Show loading skeleton
    if (isLoading) {
      return <Skeleton className={cn('h-[300px] w-full', className)} />
    }

    // Check if we have data
    if (!data || data.length === 0) {
      return <NoDataAvailable className={className} t={t} />
    }

    // Create chart configuration based on data
    const chartConfig: ChartConfig = {}
    const dataKeys: string[] = []

    // Use single color for all bars
    const singleColorSet = isPrinting ? chartColors[1] : chartColors[2]

    // Extract data keys (excluding 'key' and 'tick')
    if (data.length > 0) {
      const firstPoint = data[0]
      Object.keys(firstPoint).forEach(key => {
        if (isDataKey(key)) {
          dataKeys.push(key)
          chartConfig[key] = {
            label: key,
            color: singleColorSet.line
          }
        }
      })
    }

    const isHorizontal = orientation === 'horizontal'

    return (
      <div
        className={cn('w-full', className)}
        data-testid={testId ?? TestSelectors.webapp.BarChartSelectors.container}
        data-testid-key={testIdKey ?? chartId}
        data-chart-id={chartId}
      >
        <ChartContainer
          config={chartConfig}
          className={cn(isPrinting ? 'h-[450px]' : 'h-[300px]', 'w-full')}
        >
          <RechartsBarChart
            data={data}
            layout={isHorizontal ? 'vertical' : 'horizontal'}
            margin={
              isHorizontal
                ? { top: 10, right: 20, left: 20, bottom: 10 }
                : isPrinting
                  ? { top: 10, right: 20, left: 10, bottom: 40 }
                  : { top: 10, right: 20, left: 10, bottom: 0 }
            }
            onMouseMove={
              isPrinting
                ? undefined
                : state => {
                    if (
                      state?.activeLabel &&
                      typeof state.activeLabel === 'string'
                    ) {
                      setHoveredBar(state.activeLabel)
                    }
                  }
            }
            onMouseLeave={isPrinting ? undefined : () => setHoveredBar(null)}
          >
            <defs>
              {data.map((item, index) => {
                // Use violet gradient for printing, purple gradient otherwise
                const colorSet = singleColorSet
                const gradientCoords = getGradientCoordinates(
                  isHorizontal ? 'horizontal' : 'vertical'
                )
                return (
                  <linearGradient
                    key={`gradient-${item.key}-${index}`}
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
            {isHorizontal ? (
              <>
                <XAxis
                  type="number"
                  tickFormatter={value =>
                    t('common.currencyCompact', { amount: value })
                  }
                  style={{ fontSize: '12px' }}
                  stroke="var(--tokens-base-border)"
                  tick={{ fill: 'var(--text-muted)' }}
                />
                <YAxis
                  dataKey="tick"
                  type="category"
                  width={110}
                  style={{ fontSize: '12px', fontWeight: 500 }}
                  stroke="var(--tokens-base-border)"
                  tick={{ fill: 'var(--text-muted)' }}
                />
              </>
            ) : (
              <>
                <XAxis
                  dataKey="tick"
                  type="category"
                  height={isPrinting ? 50 : 30}
                  style={{ fontSize: '12px', fontWeight: 500 }}
                  stroke="var(--tokens-base-border)"
                  tick={{ fill: 'var(--text-muted)' }}
                  interval={0}
                />
                <YAxis
                  type="number"
                  tickFormatter={value =>
                    t('common.currencyCompact', { amount: value })
                  }
                  style={{ fontSize: '12px' }}
                  stroke="var(--tokens-base-border)"
                  tick={{ fill: 'var(--text-muted)' }}
                />
              </>
            )}
            {!isPrinting && (
              <ChartTooltip
                content={props => {
                  return (
                    <ColoredChartTooltip
                      {...props}
                      color={singleColorSet.line}
                      countData={countData}
                    />
                  )
                }}
              />
            )}
            {dataKeys.map(dataKey => (
              <Bar
                key={dataKey}
                dataKey={dataKey}
                radius={[2, 2, 0, 0]}
                barSize={200}
                isAnimationActive={!isPrinting}
                style={{
                  cursor:
                    enableClickNavigation && !isPrinting ? 'pointer' : 'default'
                }}
                onClick={
                  enableClickNavigation && !isPrinting
                    ? e => {
                        // e.payload contains the data point that was clicked
                        const denialCode = e?.payload?.key
                        if (denialCode) {
                          handleBarClick({ denialCode })
                        }
                      }
                    : undefined
                }
              >
                {data.map((entry, index) => {
                  const colorSet = useSingleColor
                    ? chartColors[4]
                    : singleColorSet
                  return (
                    <Cell
                      key={`cell-${entry.key}-${index}`}
                      fill={
                        hoveredBar === entry.tick && !isPrinting
                          ? colorSet.line
                          : `url(#gradient-${chartId}-${index})`
                      }
                      stroke={isPrinting ? 'none' : colorSet.line}
                      strokeWidth={isPrinting ? 0 : 1}
                      style={{
                        cursor:
                          enableClickNavigation && !isPrinting
                            ? 'pointer'
                            : 'default'
                      }}
                    />
                  )
                })}
              </Bar>
            ))}
          </RechartsBarChart>
        </ChartContainer>
      </div>
    )
  }
)
