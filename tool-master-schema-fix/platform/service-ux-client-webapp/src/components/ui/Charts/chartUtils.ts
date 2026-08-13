import type { ChartDataPoint } from './interfaces'

// isDataKey lives in libs/ so stores can import it without a store → UI dependency.
export { isDataKey } from '@/src/libs/charts/chartUtils'

/**
 * Selects x-axis tick keys, distributing them evenly by calendar time when
 * dateKey is available on the data points, otherwise by data-point index.
 *
 * Index-based distribution causes visible unevenness when date-dense periods
 * (e.g. many days of data in Q1) sit next to sparse periods (e.g. few data
 * points in Q3-Q4): each data point occupies the same pixel width on a
 * categorical axis, so a dense range dominates the visible space.
 *
 * Time-based distribution picks tick targets at uniform intervals across
 * [minDate, maxDate] and snaps each target to the nearest actual data point,
 * so the displayed labels are evenly spread in calendar time.
 *
 * Falls back to index-based distribution when dateKey is absent (non-date
 * axes such as bar charts with categorical labels).
 */
export const selectXAxisTickKeys = (
  dataPoints: ChartDataPoint[] | undefined,
  maxTicks: number | undefined
): string[] | undefined => {
  if (!dataPoints || dataPoints.length === 0 || !maxTicks || maxTicks < 1) {
    return undefined
  }

  if (dataPoints.length <= maxTicks) {
    return undefined
  }

  const desiredTickCount = Math.min(dataPoints.length, maxTicks)

  // --- Time-based distribution (area/line charts with ISO dateKey) ---
  // Check whether every point carries a parseable dateKey.
  const timestamps = dataPoints.map(point => {
    if (!point.dateKey) return NaN
    const ms = Date.parse(point.dateKey)
    return ms
  })

  const allTimestampsValid = timestamps.every(ts => !Number.isNaN(ts))

  if (allTimestampsValid) {
    return selectTickKeysByTime(dataPoints, timestamps, desiredTickCount)
  }

  // --- Index-based distribution (fallback for non-date categorical axes) ---
  return selectTickKeysByIndex(dataPoints, desiredTickCount)
}

/**
 * Selects tick keys by snapping evenly-spaced calendar-time targets to the
 * nearest actual data point. Always includes the first and last data points.
 * The timestamps array holds parsed ms values corresponding 1-to-1 with
 * dataPoints, and desiredTickCount includes the first and last ticks.
 */
const selectTickKeysByTime = (
  dataPoints: ChartDataPoint[],
  timestamps: number[],
  desiredTickCount: number
): string[] => {
  const minTs = timestamps[0]
  const maxTs = timestamps[timestamps.length - 1]

  const selectedIndices = new Set<number>()

  // Always anchor on the first and last data points.
  selectedIndices.add(0)
  selectedIndices.add(dataPoints.length - 1)

  if (desiredTickCount === 2) {
    return [dataPoints[0].key, dataPoints[dataPoints.length - 1].key]
  }

  // Distribute the remaining (desiredTickCount - 2) inner ticks at equal
  // calendar-time intervals and snap each to the nearest data point.
  const innerCount = desiredTickCount - 2
  for (let i = 1; i <= innerCount; i++) {
    const targetTs = minTs + ((maxTs - minTs) * i) / (innerCount + 1)
    const nearestIndex = findNearestTimestampIndex(timestamps, targetTs)
    selectedIndices.add(nearestIndex)
  }

  return Array.from(selectedIndices)
    .sort((a, b) => a - b)
    .map(index => dataPoints[index].key)
}

/**
 * Finds the index in a sorted array of epoch-ms timestamps whose value is
 * closest to targetTs, using binary search for O(log n) performance.
 */
const findNearestTimestampIndex = (
  timestamps: number[],
  targetTs: number
): number => {
  let lo = 0
  let hi = timestamps.length - 1

  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (timestamps[mid] < targetTs) {
      lo = mid + 1
    } else {
      hi = mid
    }
  }

  // lo is the first index >= targetTs; compare with the predecessor to find
  // whichever is actually closer.
  if (lo > 0 && targetTs - timestamps[lo - 1] < timestamps[lo] - targetTs) {
    return lo - 1
  }
  return lo
}

/**
 * Selects categorical X-axis tick keys by data-point index, guaranteeing the
 * range anchors (first, midpoint, last) are always visible and distributing
 * any remaining ticks evenly around the midpoint.
 *
 * Used as a fallback when dateKey is absent (non-date categorical axes).
 */
const selectTickKeysByIndex = (
  dataPoints: ChartDataPoint[],
  desiredTickCount: number
): string[] => {
  if (desiredTickCount === 1) {
    return [dataPoints[0].key]
  }

  if (desiredTickCount === 2) {
    return [dataPoints[0].key, dataPoints[dataPoints.length - 1].key]
  }

  const lastIndex = dataPoints.length - 1
  const middleIndex = Math.floor(lastIndex / 2)
  const additionalTickCount = desiredTickCount - 3
  const leftAdditionalTickCount = Math.floor(additionalTickCount / 2)
  const rightAdditionalTickCount = additionalTickCount - leftAdditionalTickCount

  const buildInnerIndices = (
    startIndex: number,
    endIndex: number,
    count: number
  ): number[] => {
    return Array.from({ length: count }, (_, position) => {
      const index = Math.round(
        startIndex + ((endIndex - startIndex) * (position + 1)) / (count + 1)
      )

      return Math.min(Math.max(index, startIndex + 1), endIndex - 1)
    })
  }

  const tickIndices = [
    0,
    ...buildInnerIndices(0, middleIndex, leftAdditionalTickCount),
    middleIndex,
    ...buildInnerIndices(middleIndex, lastIndex, rightAdditionalTickCount),
    lastIndex
  ]

  const uniqueSortedTickIndices = Array.from(new Set(tickIndices)).sort(
    (leftIndex, rightIndex) => leftIndex - rightIndex
  )

  return uniqueSortedTickIndices.map(index => dataPoints[index].key)
}
