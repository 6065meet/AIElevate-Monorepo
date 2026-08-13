import { useNavigate } from '@tanstack/react-router'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  XAxis,
  YAxis
} from 'recharts'
import type { RecoveryTimelineDomain } from '@/library-common-resources/validators/domains/RecoveryTimeline'
import { Stack, Text } from '@/service-design-system'
import type { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { formatClaimFlowClaimBreadcrumbLabel } from '../claimFlowBreadcrumbLabels'
import { ClaimLineHoverLayer } from './ClaimLineHoverLayer'
import { ClaimReferenceTagLabel } from './ClaimReferenceTagLabel'
import { ClaimTooltipContent } from './ClaimTooltipContent'
import { HorizontalRefLineTagLabel } from './HorizontalRefLineTagLabel'
import { RecoveryTimelineLegend } from './RecoveryTimelineLegend'
import {
  AGGREGATE_GRADIENT_ID,
  AGGREGATE_SERIES_KEY,
  CHART_HEIGHT,
  CHART_LEFT_MARGIN,
  CHART_RIGHT_MARGIN,
  CHART_TOP_MARGIN,
  CHART_X_AXIS_PADDING_LEFT,
  CHART_Y_AXIS_WIDTH,
  CLAIM_TAG_LANE_HEIGHT,
  H_REF_LINE_DASHARRAY,
  H_REF_LINE_STROKE_WIDTH,
  H_REF_TAG_FLOOR_BAND,
  SERIES_STACK_ORDER,
  TRANS_BASE,
  X_AXIS_RESERVED_HEIGHT
} from './recoveryTimelineConstants'
import {
  claimTagVariantFor,
  paletteStrokeVarForSlot,
  stackedGradientId
} from './recoveryTimelinePalette'
import type { ChartDataPoint } from './recoveryTimelineTypes'
import {
  assignClaimTagLanes,
  buildAdaptiveTimeAxis,
  buildClaimServiceLineAmounts,
  buildHoveredClaimDots,
  type ClaimTagBox,
  computeNiceYAxis,
  dateStringToTimestamp,
  extendDataToDomain,
  formatShortDateLabel,
  formatYAxisTick
} from './recoveryTimelineUtils'
import { XAxisTick } from './XAxisTick'

interface RecoveryTimelineChartProps {
  timeline: RecoveryTimelineDomain.RecoveryTimelineResponse
  chartData: ChartDataPoint[]
  showStacked: boolean
  visibleStackedSeries: RecoveryTimelineDomain.RecoveryTimelineServiceLine[]
  paletteIndexMap: ReadonlyMap<string, number>
  currencyFormatter: (amount: number) => string
  t: ReturnType<typeof useTypedI18n>['t']
  allowedTagVariant: 'outline' | 'light'
}

/**
 * The Recharts AreaChart rendering for the recovery timeline.
 * Extracted from the main card to keep the card shell thin.
 */
export function RecoveryTimelineChart({
  timeline,
  chartData,
  showStacked,
  visibleStackedSeries,
  paletteIndexMap,
  currencyFormatter,
  t,
  allowedTagVariant
}: RecoveryTimelineChartProps) {
  const navigate = useNavigate()

  const chartWrapperRef = useRef<HTMLDivElement>(null)
  const [chartWidth, setChartWidth] = useState(0)

  // A claim is "active" when the user hovers/focuses its tag or hovers its line.
  // Tracking the two sources separately avoids flicker when moving between them.
  const [lineHoveredClaimId, setLineHoveredClaimId] = useState<string | null>(
    null
  )
  const [tagHoveredClaimId, setTagHoveredClaimId] = useState<string | null>(
    null
  )
  const hoveredClaimId = lineHoveredClaimId ?? tagHoveredClaimId

  // Track the rendered chart width so claim tags can be clamped within the
  // chart bounds (keeps the right-most tag from being clipped at the edge).
  useLayoutEffect(() => {
    const wrapper = chartWrapperRef.current
    if (!wrapper) return undefined

    const updateWidth = () => setChartWidth(wrapper.clientWidth)

    updateWidth()

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', updateWidth)
      return () => window.removeEventListener('resize', updateWidth)
    }

    const resizeObserver = new ResizeObserver(updateWidth)
    resizeObserver.observe(wrapper)
    return () => resizeObserver.disconnect()
  }, [])

  const [claimTagLanes, setClaimTagLanes] = useState<{
    lanes: ReadonlyMap<string, number>
    laneCount: number
  }>({ lanes: new Map(), laneCount: 1 })

  // Measure the rendered claim tags and stack any that overlap horizontally onto
  // separate rows. Measures synchronously once laid out; retries on the next
  // frame while the ResponsiveContainer is still sizing itself.
  useLayoutEffect(() => {
    const wrapper = chartWrapperRef.current
    if (!wrapper) return undefined

    let frame = 0
    let attempts = 0

    const measure = () => {
      const tagEls = wrapper.querySelectorAll<SVGForeignObjectElement>(
        'foreignObject[data-recovery-claim-tag]'
      )

      if (tagEls.length === 0 && attempts < 10) {
        attempts += 1
        frame = requestAnimationFrame(measure)
        return
      }

      const boxes: ClaimTagBox[] = []
      for (const el of tagEls) {
        const id = el.getAttribute('data-recovery-claim-tag')
        const left = Number(el.getAttribute('x'))
        const elWidth = Number(el.getAttribute('width'))

        if (!id || Number.isNaN(left) || Number.isNaN(elWidth)) continue

        boxes.push({ id, left, right: left + elWidth })
      }

      const next = assignClaimTagLanes(boxes)

      setClaimTagLanes(prev => {
        const unchanged =
          prev.laneCount === next.laneCount &&
          prev.lanes.size === next.lanes.size &&
          [...next.lanes].every(([id, lane]) => prev.lanes.get(id) === lane)

        return unchanged ? prev : next
      })
    }

    measure()

    return () => {
      if (frame) cancelAnimationFrame(frame)
    }
  }, [chartWidth, timeline.claims])

  const claimTimestamps = useMemo<number[]>(() => {
    const out: number[] = []
    for (const claim of timeline.claims) {
      const ts = dateStringToTimestamp(claim.date)
      if (ts !== null) out.push(ts)
    }
    return out
  }, [timeline])

  const xAxis = useMemo<ReturnType<typeof buildAdaptiveTimeAxis>>(() => {
    const dataTimestamps = chartData
      .map(point => point.date)
      .filter((value): value is number => typeof value === 'number')
    const allTimestamps = [...dataTimestamps, ...claimTimestamps]
    if (allTimestamps.length === 0) {
      return { ticks: [], domain: [0, 0] }
    }
    const earliest = Math.min(...allTimestamps)
    const latest = Math.max(...allTimestamps)
    return buildAdaptiveTimeAxis(earliest, latest)
  }, [chartData, claimTimestamps])

  const extendedChartData = useMemo(
    () => extendDataToDomain(chartData, xAxis.domain),
    [chartData, xAxis.domain]
  )

  const allowedAmount = timeline.summary.allowedAmount ?? 0
  const recoveredAmount = timeline.summary.recoveredAmount ?? 0

  // Tallest value actually plotted. The service areas share a stackId, so the
  // height at a point is the SUM of the visible service values, not the max of
  // any single one.
  const maxVisibleDataValue = useMemo(() => {
    let max = 0
    for (const point of chartData) {
      let stackedTotal = 0
      for (const key of Object.keys(point)) {
        if (key === 'date' || key === 'dateStr') continue
        const value = point[key]
        if (typeof value === 'number') stackedTotal += value
      }
      if (stackedTotal > max) max = stackedTotal
    }
    return max
  }, [chartData])

  // Always fold the allowed and recovered totals into the scale so their guide
  // lines stay visible no matter which service lines are selected (selecting a
  // couple of $0 services must not collapse the axis and drop the guides); also
  // fit the selected services' plotted recovery. Because all of these are
  // all-services figures (or bounded by them), the aggregate and stacked views
  // land on the identical scale and the axis never jumps on toggle.
  const yAxis = useMemo(
    () =>
      computeNiceYAxis(
        Math.max(allowedAmount, recoveredAmount, maxVisibleDataValue)
      ),
    [allowedAmount, recoveredAmount, maxVisibleDataValue]
  )
  const recoveryRatePercent =
    timeline.summary.recoveryRate != null
      ? Math.round(timeline.summary.recoveryRate * 100)
      : 0

  const recoverySummaryTooltip = (
    <div className="grid grid-cols-2 gap-x-4 gap-y-1">
      <Text variant="normal">{t(`${TRANS_BASE}.chart.tooltip.recovered`)}</Text>
      <Text variant="strong" className="tabular-nums">
        {currencyFormatter(recoveredAmount)}
      </Text>
      <Text variant="normal">{t(`${TRANS_BASE}.chart.tooltip.allowed`)}</Text>
      <Text variant="strong" className="tabular-nums">
        {currencyFormatter(allowedAmount)}
      </Text>
      <Text variant="normal">
        {t(`${TRANS_BASE}.chart.tooltip.recoveryRate`)}
      </Text>
      <Text variant="strong" className="tabular-nums">
        {recoveryRatePercent}%
      </Text>
    </div>
  )

  const claimServiceLineAmountsMap = useMemo(
    () =>
      buildClaimServiceLineAmounts(
        timeline.claims,
        visibleStackedSeries,
        paletteIndexMap
      ),
    [timeline.claims, visibleStackedSeries, paletteIndexMap]
  )

  const hoveredClaimDots = useMemo(
    () =>
      buildHoveredClaimDots(
        hoveredClaimId,
        timeline.claims,
        chartData,
        showStacked,
        visibleStackedSeries,
        paletteIndexMap
      ),
    [
      hoveredClaimId,
      timeline.claims,
      chartData,
      showStacked,
      visibleStackedSeries,
      paletteIndexMap
    ]
  )

  // Grow the top margin so stacked rows of claim tags have room above the plot.
  const chartTopMargin =
    CHART_TOP_MARGIN + (claimTagLanes.laneCount - 1) * CLAIM_TAG_LANE_HEIGHT

  // The recovered tag floats below its line. When the recovered line sits within
  // a tag-band of the chart floor (e.g. a fully denied 0% encounter) the tag
  // would drop into the X-axis date labels. Estimate the recovered line's
  // distance from the floor in px; if it is closer than the band, reserve that
  // band below the axis and push the date labels down by the same amount.
  const approxPlotHeight = Math.max(
    CHART_HEIGHT - chartTopMargin - X_AXIS_RESERVED_HEIGHT,
    1
  )
  const recoveredLineToFloorPx =
    yAxis.ceiling > 0 ? (recoveredAmount / yAxis.ceiling) * approxPlotHeight : 0
  const recoveredTagAtFloor = recoveredLineToFloorPx < H_REF_TAG_FLOOR_BAND
  const chartBottomMargin = recoveredTagAtFloor ? H_REF_TAG_FLOOR_BAND : 0
  const xAxisLabelOffset = 12 + (recoveredTagAtFloor ? H_REF_TAG_FLOOR_BAND : 0)

  // Legend entries for the visible service lines (same order as the chart stack).
  const legendSeries = visibleStackedSeries.map(line => ({
    id: line.id,
    label: line.label,
    color: paletteStrokeVarForSlot(paletteIndexMap.get(line.id) ?? 0)
  }))

  return (
    <Stack spacing={2}>
      <div
        ref={chartWrapperRef}
        className="relative w-full"
        style={{ height: CHART_HEIGHT }}
      >
        <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
          <AreaChart
            data={extendedChartData}
            margin={{
              top: chartTopMargin,
              right: CHART_RIGHT_MARGIN,
              bottom: chartBottomMargin,
              left: CHART_LEFT_MARGIN
            }}
            reverseStackOrder={SERIES_STACK_ORDER === 'desc'}
          >
            <defs>
              <linearGradient
                id={AGGREGATE_GRADIENT_ID}
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop
                  offset="5%"
                  stopColor="hsl(var(--chart-series-1-stroke))"
                  stopOpacity={0.5}
                />
                <stop
                  offset="95%"
                  stopColor="hsl(var(--chart-series-1-stroke))"
                  stopOpacity={0.05}
                />
              </linearGradient>
              {visibleStackedSeries.map(line => {
                const idx = (paletteIndexMap.get(line.id) ?? 0) + 1
                return (
                  <linearGradient
                    key={line.id}
                    id={stackedGradientId(line.id)}
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop
                      offset="5%"
                      stopColor={`hsl(var(--chart-series-${idx}-stroke))`}
                      stopOpacity={0.6}
                    />
                    <stop
                      offset="95%"
                      stopColor={`hsl(var(--chart-series-${idx}-stroke))`}
                      stopOpacity={0.1}
                    />
                  </linearGradient>
                )
              })}
            </defs>
            <CartesianGrid
              vertical={false}
              stroke="var(--tokens-base-border)"
              strokeOpacity={1}
            />
            <XAxis
              dataKey="date"
              type="number"
              scale="time"
              domain={xAxis.domain}
              ticks={xAxis.ticks}
              // Render every curated tick. Recharts defaults to
              // interval="preserveEnd", which thins from the right and silently
              // drops the leading tick (so a single-day range showed only the
              // 2nd and 3rd of its three ticks). buildAdaptiveTimeAxis already
              // controls tick density, so show them all.
              interval={0}
              tick={tickProps => (
                <XAxisTick
                  {...tickProps}
                  ticks={xAxis.ticks}
                  formatter={formatShortDateLabel}
                  labelOffset={xAxisLabelOffset}
                />
              )}
              tickLine={false}
              axisLine={{ stroke: 'var(--tokens-base-border)' }}
              stroke="var(--tokens-base-border)"
              allowDataOverflow={false}
              padding={{ left: CHART_X_AXIS_PADDING_LEFT, right: 0 }}
            />
            <YAxis
              domain={[0, yAxis.ceiling]}
              ticks={yAxis.ticks}
              tickFormatter={formatYAxisTick}
              tick={{ fontSize: 11, fill: 'var(--text-muted)' }}
              tickLine={false}
              axisLine={{ stroke: 'var(--tokens-base-border)' }}
              stroke="var(--tokens-base-border)"
              width={CHART_Y_AXIS_WIDTH}
              tickMargin={4}
              allowDataOverflow={false}
            />
            {/*
             * Areas are rendered before the reference lines so the claim tags
             * and the allowed/recovered tags paint on top of the area fills
             * instead of being buried beneath them.
             */}
            {showStacked ? (
              visibleStackedSeries.map(line => (
                <Area
                  key={line.id}
                  type="monotone"
                  dataKey={line.id}
                  name={line.label}
                  stackId="recovery"
                  stroke={paletteStrokeVarForSlot(
                    paletteIndexMap.get(line.id) ?? 0
                  )}
                  fill={`url(#${stackedGradientId(line.id)})`}
                  fillOpacity={1}
                  strokeWidth={1.5}
                  dot={false}
                  isAnimationActive={false}
                />
              ))
            ) : (
              <Area
                type="monotone"
                dataKey={AGGREGATE_SERIES_KEY}
                stroke="hsl(var(--chart-series-1-stroke))"
                fill={`url(#${AGGREGATE_GRADIENT_ID})`}
                fillOpacity={1}
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
              />
            )}
            {/*
             * Reference lines render in two passes: every line first, then every
             * tag. This keeps the claim tags and the allowed/recovered tags on
             * top of the vertical claim lines instead of being cut by them.
             */}
            {/* Pass 1 - claim lines (each with a wide hover hit area). */}
            {timeline.claims.map(claim => {
              const claimTimestamp = dateStringToTimestamp(claim.date)
              if (claimTimestamp === null) return null
              return (
                <ReferenceLine
                  key={`line-${claim.id}`}
                  x={claimTimestamp}
                  stroke="none"
                  ifOverflow="extendDomain"
                  label={
                    <ClaimLineHoverLayer
                      claimId={claim.id}
                      hovered={hoveredClaimId === claim.id}
                      onHoverChange={setLineHoveredClaimId}
                      onActivate={() =>
                        navigate({
                          to: '/claim-flow/2/claims/$claimId/details',
                          params: { claimId: claim.id }
                        })
                      }
                    />
                  }
                />
              )
            })}
            {/*
             * Pass 1 - allowed / recovered guide lines. Both render even when
             * their amount is 0 (a $0 allowed or 0% recovered line still belongs
             * on the chart, e.g. a fully denied encounter).
             */}
            <ReferenceLine
              y={allowedAmount}
              stroke="hsl(var(--muted-foreground))"
              strokeWidth={H_REF_LINE_STROKE_WIDTH}
              strokeDasharray={H_REF_LINE_DASHARRAY}
              ifOverflow="extendDomain"
            />
            <ReferenceLine
              y={recoveredAmount}
              stroke="hsl(var(--chart-series-1-stroke))"
              strokeWidth={H_REF_LINE_STROKE_WIDTH}
              strokeDasharray={H_REF_LINE_DASHARRAY}
              ifOverflow="hidden"
            />
            {/* Active dots on the series at the hovered claim's date. */}
            {hoveredClaimDots.map(dot => (
              <ReferenceDot
                key={dot.key}
                x={dot.x}
                y={dot.y}
                r={dot.radius}
                fill={dot.color}
                stroke="none"
                ifOverflow="extendDomain"
              />
            ))}
            {/*
             * Pass 2 - allowed / recovered tags, on top of every line. Both
             * render even at 0 so the lines are always labelled.
             */}
            <ReferenceLine
              y={allowedAmount}
              stroke="none"
              ifOverflow="extendDomain"
              label={
                <HorizontalRefLineTagLabel
                  label={t(`${TRANS_BASE}.chart.allowedLabel`, {
                    amount: currencyFormatter(allowedAmount)
                  })}
                  variant={allowedTagVariant}
                  tooltipContent={recoverySummaryTooltip}
                />
              }
            />
            <ReferenceLine
              y={recoveredAmount}
              stroke="none"
              ifOverflow="hidden"
              label={
                <HorizontalRefLineTagLabel
                  label={t(`${TRANS_BASE}.chart.recoveredLabel`, {
                    percent: recoveryRatePercent
                  })}
                  variant="success"
                  // Per design, the recovered tag sits below its line while
                  // the allowed tag sits above its line, so the two never
                  // overlap when the recovered amount approaches allowed.
                  below
                  tooltipContent={recoverySummaryTooltip}
                />
              }
            />
            {/* Pass 2 - claim tags, on top of every line. */}
            {timeline.claims.map(claim => {
              const claimTimestamp = dateStringToTimestamp(claim.date)
              if (claimTimestamp === null) return null
              const displayId = formatClaimFlowClaimBreadcrumbLabel(
                t,
                claim.claimId
              )
              const ariaLabel = t(`${TRANS_BASE}.claimTag.tooltipTitle`, {
                id: displayId
              })
              const serviceLineAmounts =
                claimServiceLineAmountsMap.get(claim.id) ?? []
              const claimTooltipContent = (
                <ClaimTooltipContent
                  claim={claim}
                  displayId={displayId}
                  showBreakdown={showStacked}
                  serviceLineAmounts={serviceLineAmounts}
                  currencyFormatter={currencyFormatter}
                  t={t}
                />
              )
              return (
                <ReferenceLine
                  key={`tag-${claim.id}`}
                  x={claimTimestamp}
                  stroke="none"
                  ifOverflow="extendDomain"
                  label={
                    <ClaimReferenceTagLabel
                      claimId={claim.id}
                      displayId={displayId}
                      href={`/claim-flow/2/claims/${encodeURIComponent(claim.id)}/details`}
                      variant={claimTagVariantFor(claim.id)}
                      ariaLabel={ariaLabel}
                      tooltipContent={claimTooltipContent}
                      chartWidth={chartWidth}
                      lane={claimTagLanes.lanes.get(claim.id) ?? 0}
                      hovered={hoveredClaimId === claim.id}
                      onHoverChange={setTagHoveredClaimId}
                    />
                  }
                />
              )
            })}
          </AreaChart>
        </ResponsiveContainer>
      </div>
      {/* Show the legend whenever service lines are stacked. showStacked is
          true only when the toggle is enabled and at least one service line is
          selected; with none selected the chart falls back to the aggregate
          (showStacked false) and the legend is correctly hidden. */}
      {showStacked ? <RecoveryTimelineLegend series={legendSeries} /> : null}
    </Stack>
  )
}
