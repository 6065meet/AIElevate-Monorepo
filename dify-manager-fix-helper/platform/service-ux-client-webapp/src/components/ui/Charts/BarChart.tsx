import { useNavigate } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useId, useMemo, useState } from 'react'
import { Bar, Cell, BarChart as RechartsBarChart, XAxis, YAxis } from 'recharts'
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
    enableClickNavigation = false,
    useSingleColor = false,
    isPrinting = false,
    orientation = 'vertical',
    isLoading = false
  }: BarChartProps) => {
    const { t } = useTypedI18n()
    const navigate = useNavigate()
    const { dashboardStore } = useStores()
    const chartId = useId()
    const [hoveredBar, setHoveredBar] = useState<string | null>(null)

    // Create the click handler using the factory function
    const handleBarClick = useMemo(
      () => createChartClickHandler(navigate, dashboardStore),
      [navigate, dashboardStore]
    )

    // Show loading skeleton
    if (isLoading) {
      return <Skeleton className={cn('h-[300px] w-full', className)} />
    }

    // Check if we have data
    if (!data || data.length === 0) {
      return (
        <NoDataAvailable
          testId={testId ? `${testId}-no-data` : undefined}
          className={className}
          t={t}
        />
      )
    }

    // Create chart configuration based on data
    const chartConfig: ChartConfig = {}
    const dataKeys: string[] = []

    // Extract data keys (excluding 'key' and 'tick')
    if (data.length > 0) {
      const firstPoint = data[0]
      Object.keys(firstPoint).forEach((key, index) => {
        if (isDataKey(key)) {
          dataKeys.push(key)
          const colorSet = chartColors[index % chartColors.length]
          chartConfig[key] = {
            label: key,
            color: colorSet.line
          }
        }
      })
    }

    const isHorizontal = orientation === 'horizontal'

    return (
      <div
        className={cn('w-full', className)}
        data-testid={testId}
        data-chart-id={chartId}
      >
        <ChartContainer
          config={chartConfig}
          className={cn(
            isPrinting ? 'h-[300px] mb-[50px]' : 'h-[300px]',
            'w-full'
          )}
        >
          <RechartsBarChart
            data={data}
            layout={isHorizontal ? 'vertical' : 'horizontal'}
            margin={
              isHorizontal
                ? { top: 10, right: 20, left: 20, bottom: 10 }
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
                const colorSet = useSingleColor
                  ? chartColors[4]
                  : chartColors[index % chartColors.length]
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
            {isHorizontal ? (
              <>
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
                  width={110}
                  style={{ fontSize: '13px', fontWeight: 500 }}
                  stroke="hsl(var(--muted-foreground))"
                />
              </>
            ) : (
              <>
                <XAxis
                  dataKey="tick"
                  type="category"
                  height={30}
                  style={{ fontSize: '13px', fontWeight: 500 }}
                  stroke="hsl(var(--muted-foreground))"
                />
                <YAxis
                  type="number"
                  tickFormatter={value =>
                    t('common.currencyCompact', { amount: value })
                  }
                  style={{ fontSize: '12px' }}
                  stroke="hsl(var(--muted-foreground))"
                />
              </>
            )}
            {!isPrinting && (
              <ChartTooltip
                content={props => {
                  const colorIndex = data.findIndex(
                    item => item.tick === props.label
                  )
                  const colorSet =
                    chartColors[colorIndex % chartColors.length] ||
                    chartColors[0]
                  return (
                    <ColoredChartTooltip
                      {...props}
                      color={colorSet.line}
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
                    : chartColors[index % chartColors.length]
                  return (
                    <Cell
                      key={`cell-${entry.key}-${index}`}
                      fill={
                        hoveredBar === entry.tick && !isPrinting
                          ? colorSet.line
                          : `url(#gradient-${chartId}-${index})`
                      }
                      stroke={colorSet.line}
                      strokeWidth={1}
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
