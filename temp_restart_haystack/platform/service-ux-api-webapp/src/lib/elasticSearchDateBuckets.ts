type DateRange = { start: string; end: string }

type ESRangeBuckets = Record<
  string,
  { range: Record<string, { gte: string; lt: string }> }
>

export enum BucketType {
  FULL_MONTH = 'FULL_MONTH',
  QUARTER = 'QUARTER',
  FULL_YEAR = 'FULL_YEAR',
  DAILY = 'DAILY',
  FIVE_BUCKETS = 'FIVE_BUCKETS',
  SIX_BUCKETS = 'SIX_BUCKETS'
}

export type DateRangeBucketsResult = {
  buckets: ESRangeBuckets
  bucketType: BucketType
  bucketMetadata: Record<string, DateRange>
}

export function buildDateRangeBuckets(
  range: DateRange,
  fieldName: string
): DateRangeBucketsResult {
  const { buckets, bucketType } = makeBucketsFromRange(range)
  const out: ESRangeBuckets = {}
  const bucketMetadata: Record<string, DateRange> = {}

  const entries = Object.entries(buckets).sort(
    (a, b) => Date.parse(a[1].s) - Date.parse(b[1].s)
  )

  for (const [, v] of entries) {
    const gte = v.s
    const lt = nextDayStartZFromEnd(v.e)
    const bucketKey = gte

    out[bucketKey] = { range: { [fieldName]: { gte, lt } } }

    // Store metadata with start/end dates in same ISO format as bucketKey
    bucketMetadata[bucketKey] = {
      start: v.s,
      end: v.e
    }
  }

  return { buckets: out, bucketType, bucketMetadata }
}

/* ================= Core bucketing (UTC-safe) ================= */

type BucketRange = { s: string; e: string }
type Buckets = Record<string, BucketRange>
type BucketsWithType = { buckets: Buckets; bucketType: BucketType }

function makeBucketsFromRange(range: DateRange): BucketsWithType {
  const s = toUtcDate(range.start)
  const e = toUtcDate(range.end)
  if (e.getTime() < s.getTime()) throw new Error('end < start')

  // 1) Full single month
  if (isFullSingleMonthUTC(s, e)) {
    return {
      buckets: bucketsForFullMonthUTC(s),
      bucketType: BucketType.FULL_MONTH
    }
  }

  // 2) Exact quarter
  if (isExactQuarterUTC(s, e)) {
    return { buckets: bucketsForQuarterUTC(s), bucketType: BucketType.QUARTER }
  }

  // 3) Full calendar year → 6 month-aligned buckets (2 months each)
  if (isFullYearUTC(s, e)) {
    return {
      buckets: bucketsForFullYearUTC(s),
      bucketType: BucketType.FULL_YEAR
    }
  }

  // 4) Longer than 3 months → 6 evenly distributed buckets
  if (calendarMonthsDiff(s, e) >= 4) {
    return {
      buckets: bucketsEvenUTC(s, e, 6),
      bucketType: BucketType.SIX_BUCKETS
    }
  }

  const totalDays = diffDaysInclusiveUTC(s, e)

  // 5) 1–10 days → per-day buckets
  if (totalDays <= 10) {
    return { buckets: bucketsPerDayUTC(s, e), bucketType: BucketType.DAILY }
  }

  // 6) 11–31 days → 5 evenly distributed
  if (totalDays <= 31) {
    return {
      buckets: bucketsEvenUTC(s, e, 5),
      bucketType: BucketType.FIVE_BUCKETS
    }
  }

  // Fallback
  return {
    buckets: bucketsEvenUTC(s, e, 5),
    bucketType: BucketType.FIVE_BUCKETS
  }
}

/* ===================== UTC utilities ===================== */

function toUtcDate(ymd: string): Date {
  return new Date(`${ymd}T00:00:00Z`)
}
function addDaysUTC(d: Date, n: number): Date {
  const x = new Date(d.getTime())
  x.setUTCDate(x.getUTCDate() + n)
  return x
}
function addMonthsUTC(d: Date, n: number): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1))
}
function stripUtcTime(d: Date): Date {
  const x = new Date(d.getTime())
  x.setUTCHours(0, 0, 0, 0)
  return x
}
function diffDaysInclusiveUTC(a: Date, b: Date): number {
  const A = stripUtcTime(a).getTime()
  const B = stripUtcTime(b).getTime()
  return Math.floor((B - A) / 86400000) + 1
}
function firstOfMonthUTC(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1))
}
function lastOfMonthUTC(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0))
}
function ymdUTC(d: Date): string {
  const y = d.getUTCFullYear()
  const m = String(d.getUTCMonth() + 1).padStart(2, '0')
  const day = String(d.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}
function startOfDayZ(d: Date): string {
  return `${ymdUTC(d)}T00:00:00Z`
}
function endOfDayZ(d: Date): string {
  return `${ymdUTC(d)}T23:59:59Z`
}
function nextDayStartZFromEnd(endStr: string): string {
  const d = new Date(endStr)
  const next = new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1)
  )
  return `${ymdUTC(next)}T00:00:00Z`
}
function calendarMonthsDiff(s: Date, e: Date): number {
  return (
    (e.getUTCFullYear() - s.getUTCFullYear()) * 12 +
    (e.getUTCMonth() - s.getUTCMonth())
  )
}

/* ===================== Scenario checks ===================== */

function isFullSingleMonthUTC(s: Date, e: Date): boolean {
  const sameMonth =
    s.getUTCFullYear() === e.getUTCFullYear() &&
    s.getUTCMonth() === e.getUTCMonth()
  if (!sameMonth) return false
  return (
    s.getTime() === firstOfMonthUTC(s).getTime() &&
    e.getTime() === lastOfMonthUTC(s).getTime()
  )
}
function isQuarterStartMonth(m0: number): boolean {
  return m0 === 0 || m0 === 3 || m0 === 6 || m0 === 9 // Jan/Apr/Jul/Oct
}
function isExactQuarterUTC(s: Date, e: Date): boolean {
  if (s.getUTCDate() !== 1) return false
  if (!isQuarterStartMonth(s.getUTCMonth())) return false
  const expectedEnd = lastOfMonthUTC(
    new Date(Date.UTC(s.getUTCFullYear(), s.getUTCMonth() + 2, 1))
  )
  return e.getTime() === expectedEnd.getTime()
}

function isFullYearUTC(s: Date, e: Date): boolean {
  // Jan 1 ... Dec 31 of the same year
  const startOfYear = new Date(Date.UTC(s.getUTCFullYear(), 0, 1))
  const endOfYear = new Date(Date.UTC(s.getUTCFullYear(), 12, 0)) // Dec 31
  return (
    s.getTime() === startOfYear.getTime() && e.getTime() === endOfYear.getTime()
  )
}

/* ===================== Bucket builders ===================== */

// Full single month → [1–7], [8–14], [15–21], [22–28], [29–end]
function bucketsForFullMonthUTC(s: Date): Buckets {
  const y = s.getUTCFullYear()
  const m = s.getUTCMonth()
  const last = lastOfMonthUTC(s).getUTCDate()
  const segments: [number, number][] = [
    [1, 7],
    [8, 14],
    [15, 21],
    [22, 28],
    [29, last]
  ]

  const out: Buckets = {}
  segments.forEach(([d1, d2], i) => {
    // Skip this segment if the start day doesn't exist in this month
    if (d1 > last) return

    const st = new Date(Date.UTC(y, m, d1))
    const en = new Date(Date.UTC(y, m, Math.min(d2, last)))
    out[`b${i + 1}`] = { s: startOfDayZ(st), e: endOfDayZ(en) }
  })
  return out
}

// Exact quarter → per-month buckets
function bucketsForQuarterUTC(s: Date): Buckets {
  const m0 = firstOfMonthUTC(s)
  const m1 = firstOfMonthUTC(addMonthsUTC(s, 1))
  const m2 = firstOfMonthUTC(addMonthsUTC(s, 2))
  return {
    b1: { s: startOfDayZ(m0), e: endOfDayZ(lastOfMonthUTC(m0)) },
    b2: { s: startOfDayZ(m1), e: endOfDayZ(lastOfMonthUTC(m1)) },
    b3: { s: startOfDayZ(m2), e: endOfDayZ(lastOfMonthUTC(m2)) }
  }
}

// 1–10 days → per-day buckets
function bucketsPerDayUTC(s: Date, e: Date): Buckets {
  const out: Buckets = {}
  const n = diffDaysInclusiveUTC(s, e)
  for (let i = 0; i < n; i++) {
    const day = addDaysUTC(s, i)
    out[`b${i + 1}`] = { s: startOfDayZ(day), e: endOfDayZ(day) }
  }
  return out
}

// Full-year 6-bucket builder (2 months each)
function bucketsForFullYearUTC(s: Date): Buckets {
  const y = s.getUTCFullYear()
  // Month pairs: [0,1], [2,3], [4,5], [6,7], [8,9], [10,11]
  const pairs: [number, number][] = [
    [0, 1],
    [2, 3],
    [4, 5],
    [6, 7],
    [8, 9],
    [10, 11]
  ]

  const out: Buckets = {}
  pairs.forEach(([,], i) => {
    const [mStart, mEnd] = pairs[i]
    const st = new Date(Date.UTC(y, mStart, 1))
    const en = new Date(Date.UTC(y, mEnd + 1, 0)) // last day of end month
    out[`b${i + 1}`] = { s: startOfDayZ(st), e: endOfDayZ(en) }
  })
  return out
}

// Generic: split entire span into N contiguous, nearly-even buckets
function bucketsEvenUTC(s: Date, e: Date, parts: number): Buckets {
  const total = diffDaysInclusiveUTC(s, e)
  const base = Math.floor(total / parts)
  let remainder = total % parts

  const sizes = Array.from({ length: parts }, () => base).map(v => {
    if (remainder > 0) {
      remainder--
      return v + 1
    }
    return v
  })

  const out: Buckets = {}
  let cursor = new Date(s.getTime())
  sizes.forEach((len, i) => {
    if (len <= 0) return
    const st = new Date(cursor.getTime())
    const en = addDaysUTC(cursor, len - 1)
    out[`b${i + 1}`] = { s: startOfDayZ(st), e: endOfDayZ(en) }
    cursor = addDaysUTC(en, 1)
  })
  return out
}
