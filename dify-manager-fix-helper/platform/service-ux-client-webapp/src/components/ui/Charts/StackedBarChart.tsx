import { observer } from 'mobx-react-lite'
import { Bar, Cell, BarChart as RechartsBarChart, XAxis, YAxis } from 'recharts'
import { Skeleton } from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { cn } from '@/src/libs/utils'
import { ChartContainer, ChartTooltip } from '../chart'
import { ColoredChartTooltip } from './ColoredChartTooltip'
import { chartColors, getGradientCoordinates } from './chartColors'
import type { ChartDataPoint } from './interfaces'
import { NoDataAvailable } from './NoDataAvailable'
import { StackedBarChartTable } from './StackedBarChartTable'
import {
  sanitizeKeyForGradientId,
  useStackedBarChartData
} from './useStackedBarChartData'

interface StackedBarChartProps {
  data: ChartDataPoint[]
  countData?: Map<string, Record<string, number>>
  top5DenialCodes?: string[]
  top5Payers?: string[]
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
    top5Payers: top5PayersProp,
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
      sortedKeys,
      chartConfig,
      colorMap,
      transformedData,
      sortedPayers
    } = useStackedBarChartData(
      data,
      top5DenialCodesProp,
      top5PayersProp,
      enableClickNavigation
    )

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
              {sortedPayers.map((payer, index) => {
                const colorSet = chartColors[index % chartColors.length]
                const sanitizedKey = sanitizeKeyForGradientId(payer)
                const gradientCoords = getGradientCoordinates('vertical')

                return (
                  <linearGradient
                    key={`gradient-${payer}`}
                    id={`gradient-${chartId}-${sanitizedKey}`}
                    {...gradientCoords}
                  >
                    <stop
                      offset="0%"
                      stopColor={colorSet.line}
                      stopOpacity="1"
                    />
                    <stop
                      offset="100%"
                      stopColor={colorSet.line}
                      stopOpacity="0"
                    />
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
              width={isPrinting ? 200 : 100}
              style={{
                fontSize: isPrinting ? '12px' : '10px',
                fontWeight: 500
              }}
              stroke="hsl(var(--muted-foreground))"
              label={
                isPrinting
                  ? {
                      value: t(
                        'routes.dashboardPrint.deniedClaimsPerPayer.table.payers'
                      ),
                      angle: -90,
                      position: 'insideLeft',
                      style: {
                        textAnchor: 'middle',
                        fontSize: '20px',
                        fontWeight: 600,
                        color: 'var(--primitives-neutrals-60)'
                      }
                    }
                  : undefined
              }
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
                  const payerLabel =
                    typeof props.label === 'string' ? props.label : ''
                  const colorSet = colorMap.get(payerLabel)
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
              return (
                <Bar
                  key={dataKey}
                  dataKey={dataKey}
                  stackId="a"
                  maxBarSize={40}
                  isAnimationActive={!isPrinting}
                  cursor={enableClickNavigation ? 'pointer' : 'default'}
                >
                  {transformedData.map((entry, dataIndex) => {
                    const payer = entry.tick
                    if (typeof payer !== 'string') return null

                    const payerIndex = sortedPayers.indexOf(payer)
                    const colorSet =
                      chartColors[payerIndex % chartColors.length]
                    const sanitizedPayer = sanitizeKeyForGradientId(payer)

                    const isHovered =
                      hoveredSegment?.dataKey === dataKey &&
                      hoveredSegment?.index === dataIndex

                    const fillColor = isHovered
                      ? colorSet.line
                      : `url(#gradient-${chartId}-${sanitizedPayer})`

                    const strokeColor = colorSet.line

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
          </RechartsBarChart>
        </ChartContainer>
        {isPrinting && (
          <StackedBarChartTable
            data={data}
            countData={countData}
            sortedPayers={sortedPayers}
            sortedKeys={sortedKeys}
          />
        )}
      </div>
    )
  }
)
