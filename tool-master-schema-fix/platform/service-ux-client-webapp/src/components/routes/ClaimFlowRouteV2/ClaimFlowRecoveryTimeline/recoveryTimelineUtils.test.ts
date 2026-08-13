import { describe, expect, it } from 'vitest'
import type { RecoveryTimelineDomain } from '@/library-common-resources/validators/domains/RecoveryTimeline'
import {
  buildStackedDataPoints,
  computeNiceYAxis
} from './recoveryTimelineUtils'

describe('computeNiceYAxis', () => {
  it('returns a 0-100 axis for a $0 allowed amount', () => {
    expect(computeNiceYAxis(0)).toEqual({
      ceiling: 100,
      ticks: [0, 25, 50, 75, 100]
    })
  })

  it('keeps a tiny allowed amount on a tight axis (regression: AI-14329 $1M ceiling)', () => {
    // $12.10 used to fall through to the largest nice step (1,000,000), blowing
    // the axis up to $1M and flattening the data onto the baseline.
    const { ceiling, ticks } = computeNiceYAxis(12.1)
    expect(ceiling).toBe(20)
    expect(ticks).toEqual([0, 10, 20])
  })

  it('uses 4-6 evenly spaced ticks for mid-range amounts', () => {
    expect(computeNiceYAxis(40).ceiling).toBe(50)
    expect(computeNiceYAxis(280).ceiling).toBe(400)
  })

  it('keeps a sensible ceiling for large amounts', () => {
    expect(computeNiceYAxis(1_000_000).ceiling).toBe(1_200_000)
  })

  it('never explodes a small amount to an absurd ceiling', () => {
    for (const allowed of [1, 5, 12.1, 12.5, 20, 27, 35, 99, 100, 999]) {
      const { ceiling, ticks } = computeNiceYAxis(allowed)
      // Always covers the value, never wildly overshoots it, and is well clear
      // of the old $1M fallback.
      expect(ceiling).toBeGreaterThanOrEqual(allowed)
      expect(ceiling).toBeLessThanOrEqual(allowed * 5 + 100)
      // Ticks start at 0, end at the ceiling, and are evenly spaced.
      expect(ticks[0]).toBe(0)
      expect(ticks[ticks.length - 1]).toBe(ceiling)
    }
  })
})

describe('buildStackedDataPoints', () => {
  it('indexes selected service-line points without dropping dates from unselected lines', () => {
    const serviceLines: RecoveryTimelineDomain.RecoveryTimelineServiceLine[] = [
      {
        id: 'service-1',
        label: 'CPT-1',
        claimId: 'claim-1',
        points: [
          { date: '2026-01-02', recoveredAmount: 10 },
          { date: '2026-01-03', recoveredAmount: 20 }
        ]
      },
      {
        id: 'service-2',
        label: 'CPT-2',
        claimId: 'claim-2',
        points: [
          { date: '2026-01-01', recoveredAmount: 30 },
          { date: '2026-01-03', recoveredAmount: 40 }
        ]
      }
    ]

    const points = buildStackedDataPoints(serviceLines, new Set(['service-1']))

    expect(points.map(point => point.dateStr)).toEqual([
      '2026-01-01',
      '2026-01-02',
      '2026-01-03'
    ])
    expect(points.map(point => point['service-1'])).toEqual([0, 10, 20])
    expect(points.every(point => point['service-2'] === undefined)).toBe(true)
  })

  it('handles a representative large timeline with stable rows and values', () => {
    const serviceLineCount = 250
    const dateCount = 200
    const selectedIds = new Set(
      Array.from({ length: serviceLineCount }, (_, index) => index)
        .filter(index => index % 2 === 0)
        .map(index => `service-${index}`)
    )
    const dates = Array.from({ length: dateCount }, (_, index) =>
      new Date(Date.UTC(2026, 0, index + 1)).toISOString().slice(0, 10)
    )
    const serviceLines: RecoveryTimelineDomain.RecoveryTimelineServiceLine[] =
      Array.from({ length: serviceLineCount }, (_, serviceIndex) => ({
        id: `service-${serviceIndex}`,
        label: `CPT-${serviceIndex}`,
        claimId: `claim-${serviceIndex}`,
        points: dates.map((date, dateIndex) => ({
          date,
          recoveredAmount: serviceIndex + dateIndex
        }))
      }))

    const points = buildStackedDataPoints(serviceLines, selectedIds)

    expect(points).toHaveLength(dateCount)
    expect(points[0].dateStr).toBe('2026-01-01')
    expect(points.at(-1)?.dateStr).toBe('2026-07-19')
    expect(points[0]['service-0']).toBe(0)
    expect(points.at(-1)?.['service-248']).toBe(447)
    expect(points[0]['service-249']).toBeUndefined()
    expect(Object.keys(points[0])).toHaveLength(selectedIds.size + 2)
  })
})
