import type { RecoveryTimelineDomain } from '@/library-common-resources/validators/domains/RecoveryTimeline'
import type { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { isoStringToDateOrNull } from '@/src/libs/helpers/dates'
import {
  AGGREGATE_SERIES_KEY,
  CLAIM_TAG_LANE_MIN_GAP,
  SERIES_STACK_ORDER
} from './recoveryTimelineConstants'
import { paletteStrokeVarForSlot } from './recoveryTimelinePalette'
import type {
  ChartDataPoint,
  ClaimServiceLineAmount,
  HoveredClaimDot
} from './recoveryTimelineTypes'

/**
 * Parses a YYYY-MM-DD or full ISO date string into a UTC epoch-millis timestamp.
 * Returns `null` if the string is not a valid date.
 */
export function dateStringToTimestamp(dateStr: string): number | null {
  return isoStringToDateOrNull(dateStr)?.getTime() ?? null
}

/**
 * Builds aggregate data points by summing all service line recovered amounts per date.
 */
export function buildAggregateDataPoints(
  serviceLines: RecoveryTimelineDomain.RecoveryTimelineServiceLine[]
): ChartDataPoint[] {
  if (serviceLines.length === 0) return []

  const dateAmountMap = new Map<string, number>()

  for (const serviceLine of serviceLines) {
    for (const point of serviceLine.points) {
      const existing = dateAmountMap.get(point.date) ?? 0
      dateAmountMap.set(point.date, existing + point.recoveredAmount)
    }
  }

  return [...dateAmountMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .flatMap(([dateStr, recoveredAmount]): ChartDataPoint[] => {
      const timestamp = dateStringToTimestamp(dateStr)
      if (timestamp === null) return []
      return [
        {
          date: timestamp,
          dateStr,
          [AGGREGATE_SERIES_KEY]: recoveredAmount
        }
      ]
    })
}

/**
 * Builds stacked data points where each service line's recoveredAmount is a separate field.
 */
export function buildStackedDataPoints(
  serviceLines: RecoveryTimelineDomain.RecoveryTimelineServiceLine[],
  selectedIds: ReadonlySet<string>
): ChartDataPoint[] {
  if (serviceLines.length === 0) return []

  // Index rows while walking the points once. The former date × service-line
  // loop called Array.find for every cell, making large timelines cubic in the
  // number of claim dates/service lines. Preserve date rows for unselected
  // lines so toggling a subset retains the same time axis.
  const rowsByDate = new Map<string, ChartDataPoint>()
  const selectedServiceLines = serviceLines.filter(serviceLine =>
    selectedIds.has(serviceLine.id)
  )
  for (const serviceLine of serviceLines) {
    const isSelected = selectedIds.has(serviceLine.id)

    for (const point of serviceLine.points) {
      let row = rowsByDate.get(point.date)

      if (!row) {
        const timestamp = dateStringToTimestamp(point.date)
        if (timestamp === null) continue

        row = { date: timestamp, dateStr: point.date }
        rowsByDate.set(point.date, row)
      }

      if (isSelected) {
        row[serviceLine.id] = point.recoveredAmount
      }
    }
  }

  return [...rowsByDate.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, row]) => {
      // Preserve the explicit $0 values the chart received before this data was
      // indexed: Recharts needs them to keep a selected service's area flat
      // between its claim events rather than treating the value as a gap.
      for (const serviceLine of selectedServiceLines) {
        row[serviceLine.id] ??= 0
      }

      return row
    })
}

/**
 * Returns the total recovered amount for a service line.
 */
export function totalRecoveredForLine(
  line: RecoveryTimelineDomain.RecoveryTimelineServiceLine
): number {
  if (line.points.length === 0) return 0
  return line.points[line.points.length - 1].recoveredAmount
}

/**
 * Returns a new array of service lines sorted by total recovered amount.
 */
export function sortServiceLinesByRecovery(
  lines: RecoveryTimelineDomain.RecoveryTimelineServiceLine[]
): RecoveryTimelineDomain.RecoveryTimelineServiceLine[] {
  return [...lines].sort((a, b) => {
    const diff = totalRecoveredForLine(b) - totalRecoveredForLine(a)
    const ordered = SERIES_STACK_ORDER === 'desc' ? diff : -diff
    if (ordered !== 0) return ordered
    return a.id.localeCompare(b.id)
  })
}

/**
 * Formats an amount as compact currency, e.g. "$4.6K".
 */
export function formatCompactCurrency(amount: number): string {
  return `$${Number(amount).toLocaleString('en-US', {
    notation: 'compact',
    maximumFractionDigits: 1
  })}`
}

/**
 * Formats a tooltip date label using the standard i18n date format.
 */
export function formatTooltipDateLabel(
  date: string | number,
  t: ReturnType<typeof useTypedI18n>['t']
): string {
  let parsed: Date | null
  if (typeof date === 'number') {
    parsed = new Date(date)
  } else {
    const datePart = date.includes('T') ? date.slice(0, 10) : date
    parsed = isoStringToDateOrNull(datePart)
  }
  if (!parsed || Number.isNaN(parsed.getTime())) {
    return typeof date === 'string' ? date : ''
  }
  return t('common.dates.standard', { date: parsed })
}

/**
 * Formats a UTC timestamp as MM/DD for X-axis ticks.
 */
export function formatShortDateLabel(timestamp: number): string {
  const parsed = new Date(timestamp)
  if (Number.isNaN(parsed.getTime())) return ''
  return parsed.toLocaleDateString('en-US', {
    month: '2-digit',
    day: '2-digit',
    timeZone: 'UTC'
  })
}

/**
 * Formats a Y-axis tick value as a compact dollar amount.
 */
export function formatYAxisTick(value: number): string {
  return `$${Number(value).toLocaleString('en-US', {
    notation: 'compact',
    maximumFractionDigits: 1
  })}`
}

// --- Axis building utilities ---

const MS_PER_DAY = 24 * 60 * 60 * 1000

function addUtcDays(timestamp: number, days: number): number {
  return timestamp + days * MS_PER_DAY
}

function addUtcMonths(timestamp: number, months: number): number {
  const d = new Date(timestamp)
  const year = d.getUTCFullYear()
  const month = d.getUTCMonth() + months
  const day = d.getUTCDate()
  const targetMonthLastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
  return Date.UTC(year, month, Math.min(day, targetMonthLastDay))
}

function toUtcMidnight(timestamp: number): number {
  const d = new Date(timestamp)
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())
}

function startOfUtcMonth(timestamp: number): number {
  const d = new Date(timestamp)
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)
}

interface AdaptiveTickRule {
  readonly id: string
  next: (timestamp: number) => number
  floor: (timestamp: number) => number
}

const TICK_RULES: readonly { maxSpanDays: number; rule: AdaptiveTickRule }[] = [
  {
    maxSpanDays: 14,
    rule: {
      id: 'every-2-days',
      floor: ts => {
        const m = toUtcMidnight(ts)
        const day = new Date(m).getUTCDate()
        const offset = (day - 1) % 2
        return addUtcDays(m, -offset)
      },
      next: ts => addUtcDays(ts, 2)
    }
  },
  {
    maxSpanDays: 60,
    rule: {
      id: 'weekly',
      floor: ts => {
        const m = toUtcMidnight(ts)
        const dow = new Date(m).getUTCDay()
        return addUtcDays(m, -dow)
      },
      next: ts => addUtcDays(ts, 7)
    }
  },
  {
    maxSpanDays: 180,
    rule: {
      id: 'bi-weekly-on-1-and-15',
      floor: ts => {
        const m = toUtcMidnight(ts)
        const day = new Date(m).getUTCDate()
        if (day >= 15) {
          const d = new Date(m)
          return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 15)
        }
        return startOfUtcMonth(m)
      },
      next: ts => {
        const d = new Date(ts)
        const day = d.getUTCDate()
        if (day < 15) {
          return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 15)
        }
        return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)
      }
    }
  },
  {
    maxSpanDays: 365,
    rule: {
      id: 'monthly',
      floor: ts => startOfUtcMonth(ts),
      next: ts => addUtcMonths(startOfUtcMonth(ts), 1)
    }
  }
]

const QUARTERLY_RULE: AdaptiveTickRule = {
  id: 'quarterly',
  floor: ts => {
    const d = new Date(ts)
    const q = Math.floor(d.getUTCMonth() / 3) * 3
    return Date.UTC(d.getUTCFullYear(), q, 1)
  },
  next: ts => addUtcMonths(ts, 3)
}

function pickTickRule(spanDays: number): AdaptiveTickRule {
  for (const entry of TICK_RULES) {
    if (spanDays <= entry.maxSpanDays) return entry.rule
  }
  return QUARTERLY_RULE
}

/**
 * Generates an array of axis tick timestamps that bracket the data range.
 */
export function buildAdaptiveTimeAxis(
  earliestTimestamp: number,
  latestTimestamp: number
): { ticks: number[]; domain: [number, number] } {
  const start = toUtcMidnight(earliestTimestamp)
  const end = toUtcMidnight(latestTimestamp)
  const spanDays = Math.max(0, Math.round((end - start) / MS_PER_DAY))
  const rule = pickTickRule(spanDays)

  const firstAnchor = rule.floor(start)
  const paddedStart =
    firstAnchor < start ? firstAnchor : addUtcDays(firstAnchor, -1)
  const domainStart = rule.floor(paddedStart)

  const ticks: number[] = []
  let cursor = domainStart
  const MAX_TICKS = 256
  while (cursor <= end && ticks.length < MAX_TICKS) {
    ticks.push(cursor)
    cursor = rule.next(cursor)
  }
  if (ticks.length < MAX_TICKS) {
    ticks.push(cursor)
  }

  const domainEnd = ticks[ticks.length - 1] ?? end
  return { ticks, domain: [domainStart, domainEnd] }
}

/**
 * Extends sorted chart data points so the step-function reaches domain edges.
 */
export function extendDataToDomain(
  data: ChartDataPoint[],
  domain: [number, number]
): ChartDataPoint[] {
  if (data.length === 0) return data

  const [domainStart, domainEnd] = domain
  const result = [...data]

  const first = result[0]
  const last = result[result.length - 1]

  if (first.date > domainStart) {
    const leadingValues: Record<string, number> = {}
    for (const key of Object.keys(first)) {
      if (key === 'date' || key === 'dateStr') continue
      leadingValues[key] = 0
    }
    result.unshift({
      date: domainStart,
      dateStr: '',
      synthetic: true,
      ...leadingValues
    })
  }

  if (last.date < domainEnd) {
    const trailingValues: Record<string, number> = {}
    for (const key of Object.keys(last)) {
      if (key === 'date' || key === 'dateStr') continue
      const v = last[key]
      trailingValues[key] = typeof v === 'number' ? v : 0
    }
    result.push({
      date: domainEnd,
      dateStr: '',
      synthetic: true,
      ...trailingValues
    })
  }

  return result
}

const NICE_Y_STEPS: readonly number[] = [
  10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000, 20000,
  25000, 50000, 100000, 200000, 250000, 500000, 1000000
]

/**
 * Computes a "nice" Y-axis ceiling with evenly-spaced ticks.
 */
export function computeNiceYAxis(allowedAmount: number): {
  ceiling: number
  ticks: number[]
} {
  const safeAllowed = Math.max(0, allowedAmount)
  if (safeAllowed === 0) {
    return { ceiling: 100, ticks: [0, 25, 50, 75, 100] }
  }

  const target = safeAllowed * 1.1

  for (const step of NICE_Y_STEPS) {
    const ceiling = Math.ceil(target / step) * step
    const tickCount = ceiling / step
    if (tickCount >= 4 && tickCount <= 6) {
      const ticks: number[] = []
      for (let v = 0; v <= ceiling; v += step) ticks.push(v)
      return { ceiling, ticks }
    }
  }

  // No step lands in the 4-6 tick range — a very small target (e.g. a ~$12
  // allowed amount) or a very large one. Pick the step whose tick count is
  // closest to 5 instead of defaulting to the largest step, which blew tiny
  // amounts up to a $1M ceiling (AI-14329).
  let best = {
    step: NICE_Y_STEPS[0],
    ceiling: 0,
    tickDistance: Number.POSITIVE_INFINITY
  }
  for (const step of NICE_Y_STEPS) {
    const ceiling = Math.max(step, Math.ceil(target / step) * step)
    const tickDistance = Math.abs(ceiling / step - 5)
    if (tickDistance < best.tickDistance) {
      best = { step, ceiling, tickDistance }
    }
  }
  const ticks: number[] = []
  for (let v = 0; v <= best.ceiling; v += best.step) ticks.push(v)
  return { ceiling: best.ceiling, ticks }
}

// --- Claim tag / tooltip / dot builders ---

export interface ClaimTagBox {
  id: string
  left: number
  right: number
}

/**
 * Greedy lane assignment for claim tags. Tags are sorted left-to-right and each
 * is placed in the lowest row whose previous tag does not horizontally overlap
 * it (within CLAIM_TAG_LANE_MIN_GAP), so colliding tags land on separate rows.
 */
export function assignClaimTagLanes(boxes: ClaimTagBox[]): {
  lanes: Map<string, number>
  laneCount: number
} {
  const sorted = [...boxes].sort((a, b) => a.left - b.left)
  const laneRightEdges: number[] = []
  const lanes = new Map<string, number>()

  for (const box of sorted) {
    let lane = 0

    while (
      lane < laneRightEdges.length &&
      box.left < laneRightEdges[lane] + CLAIM_TAG_LANE_MIN_GAP
    ) {
      lane += 1
    }

    laneRightEdges[lane] = box.right
    lanes.set(box.id, lane)
  }

  return { lanes, laneCount: Math.max(1, laneRightEdges.length) }
}

/**
 * Builds the per-claim service-line breakdown shown in the claim tooltips. Every
 * claim lists ALL visible service lines in the same totals-based order as the
 * chart stack and the services picker — including 0s for lines that belong to
 * other claims — so the breakdown is identical across claims.
 */
export function buildClaimServiceLineAmounts(
  claims: RecoveryTimelineDomain.RecoveryTimelineClaim[],
  visibleStackedSeries: RecoveryTimelineDomain.RecoveryTimelineServiceLine[],
  paletteIndexMap: ReadonlyMap<string, number>
): Map<string, ClaimServiceLineAmount[]> {
  const map = new Map<string, ClaimServiceLineAmount[]>()

  for (const claim of claims) {
    const claimDate = claim.date.includes('T')
      ? claim.date.slice(0, 10)
      : claim.date

    const lines = visibleStackedSeries.map(serviceLine => {
      const slot = paletteIndexMap.get(serviceLine.id) ?? 0

      // A service line only contributes to the claim it belongs to; for every
      // other claim it shows 0. Both sides are the business claim id
      // (serviceLine.claimId and claim.claimId); claim.id is the ES routing id.
      let recoveredAmount = 0
      if (serviceLine.claimId === claim.claimId) {
        const point = serviceLine.points.find(p => {
          const pDate = p.date.includes('T') ? p.date.slice(0, 10) : p.date
          return pDate === claimDate
        })
        recoveredAmount =
          point?.recoveredAmount ??
          (serviceLine.points.length > 0
            ? serviceLine.points[serviceLine.points.length - 1].recoveredAmount
            : 0)
      }

      return {
        id: serviceLine.id,
        label: serviceLine.label,
        color: paletteStrokeVarForSlot(slot),
        recoveredAmount
      }
    })

    map.set(claim.id, lines)
  }

  return map
}

/**
 * Builds the active dots drawn on the series lines at the hovered claim's date.
 * In stacked mode each visible series sits at its cumulative stacked top; with
 * the largest series declared first and reverseStackOrder on, a series sits atop
 * every series declared after it, so its top is the sum from index to the end.
 */
export function buildHoveredClaimDots(
  hoveredClaimId: string | null,
  claims: RecoveryTimelineDomain.RecoveryTimelineClaim[],
  chartData: ChartDataPoint[],
  showStacked: boolean,
  visibleStackedSeries: RecoveryTimelineDomain.RecoveryTimelineServiceLine[],
  paletteIndexMap: ReadonlyMap<string, number>
): HoveredClaimDot[] {
  if (!hoveredClaimId) return []

  const claim = claims.find(c => c.id === hoveredClaimId)
  if (!claim) return []

  const timestamp = dateStringToTimestamp(claim.date)
  if (timestamp === null) return []

  const claimDate = claim.date.includes('T')
    ? claim.date.slice(0, 10)
    : claim.date
  const row = chartData.find(point => point.dateStr === claimDate)
  if (!row) return []

  if (!showStacked) {
    const value = row[AGGREGATE_SERIES_KEY]
    if (typeof value !== 'number') return []
    return [
      {
        key: AGGREGATE_SERIES_KEY,
        x: timestamp,
        y: value,
        color: 'hsl(var(--chart-series-1-stroke))',
        radius: 4
      }
    ]
  }

  return visibleStackedSeries.map((line, index) => {
    let cumulative = 0

    for (let j = index; j < visibleStackedSeries.length; j += 1) {
      const value = row[visibleStackedSeries[j].id]
      if (typeof value === 'number') cumulative += value
    }

    const slot = paletteIndexMap.get(line.id) ?? 0

    return {
      key: line.id,
      x: timestamp,
      y: cumulative,
      color: paletteStrokeVarForSlot(slot),
      radius: 4
    }
  })
}
