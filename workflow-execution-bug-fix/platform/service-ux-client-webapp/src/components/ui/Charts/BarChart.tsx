import { observer } from 'mobx-react-lite'
import { useId, useState } from 'react'
import { Bar, Cell, BarChart as RechartsBarChart, XAxis, YAxis } from 'recharts'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { cn } from '@/src/libs/utils'
import { type ChartConfig, ChartContainer, ChartTooltip } from '../chart'
import { ColoredChartTooltip } from './ColoredChartTooltip'
import { chartColors, getGradientCoordinates } from './chartColors'
import type { ChartDataPoint } from './interfaces'
import { NoDataAvailable } from './NoDataAvailable'

interface BarChartProps {
  data: ChartDataPoint[]
  countData?: Record<string, number>
  className?: string
  testId?: string
}

/**
 * Horizontal bar chart component for dashboard widgets
 */
export const BarChart = observer(
  ({ data, countData, className, testId }: BarChartProps) => {
    const { t } = useTypedI18n()
    const chartId = useId()
    const [hoveredBar, setHoveredBar] = useState<string | null>(null)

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
        if (key !== 'key' && key !== 'tick') {
          dataKeys.push(key)
          const colorSet = chartColors[index % chartColors.length]
          chartConfig[key] = {
            label: key,
            color: colorSet.line
          }
        }
      })
    }

    return (
      <div
        className={cn('w-full', className)}
        data-testid={testId}
        data-chart-id={chartId}
      >
        <ChartContainer config={chartConfig} className="h-[300px] w-full">
          <RechartsBarChart
            data={data}
            layout="vertical"
            margin={{ top: 10, right: 20, left: 10, bottom: 10 }}
            onMouseMove={state => {
              if (state?.activeLabel) {
                setHoveredBar(state.activeLabel as string)
              }
            }}
            onMouseLeave={() => setHoveredBar(null)}
          >
            <defs>
              {data.map((item, index) => {
                const colorSet = chartColors[index % chartColors.length]
                const gradientCoords = getGradientCoordinates('horizontal')
                return (
                  <linearGradient
                    key={`gradient-${item.key}-${index}`}
                    id={`gradient-${chartId}-${index}`}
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
              width={60}
              style={{ fontSize: '13px', fontWeight: 500 }}
              stroke="hsl(var(--muted-foreground))"
            />
            <ChartTooltip
              content={props => {
                const colorIndex = data.findIndex(
                  item => item.tick === props.label
                )
                const colorSet =
                  chartColors[colorIndex % chartColors.length] || chartColors[0]
                return (
                  <ColoredChartTooltip
                    {...props}
                    color={colorSet.line}
                    countData={countData}
                  />
                )
              }}
            />
            {dataKeys.map(dataKey => (
              <Bar
                key={dataKey}
                dataKey={dataKey}
                radius={[0, 2, 2, 0]}
                maxBarSize={40}
                style={{ cursor: 'default' }} // Change to 'pointer' once clickable
              >
                {data.map((entry, index) => {
                  const colorSet = chartColors[index % chartColors.length]
                  return (
                    <Cell
                      key={`cell-${entry.key}-${index}`}
                      fill={
                        hoveredBar === entry.tick
                          ? colorSet.line
                          : `url(#gradient-${chartId}-${index})`
                      }
                      stroke={colorSet.line}
                      strokeWidth={1}
                      style={{ cursor: 'default' }} // Change to 'pointer' once clickable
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
