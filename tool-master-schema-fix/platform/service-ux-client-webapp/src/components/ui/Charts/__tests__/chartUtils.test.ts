import { describe, expect, it } from 'vitest'
import { selectXAxisTickKeys } from '../chartUtils'
import type { ChartDataPoint } from '../interfaces'

const buildDataPoints = (count: number): ChartDataPoint[] =>
  Array.from({ length: count }, (_, index) => ({
    key: `point-${index + 1}`,
    tick: `Tick ${index + 1}`,
    value: index + 1
  }))

describe('chartUtils', () => {
  describe('selectXAxisTickKeys', () => {
    it('returns undefined when the series does not need tick reduction', () => {
      expect(selectXAxisTickKeys(buildDataPoints(6), 6)).toBeUndefined()
    })

    it('returns the first and last keys when only two ticks can be shown', () => {
      expect(selectXAxisTickKeys(buildDataPoints(12), 2)).toEqual([
        'point-1',
        'point-12'
      ])
    })

    it('always includes the first, midpoint, and last keys when reducing ticks', () => {
      expect(selectXAxisTickKeys(buildDataPoints(12), 6)).toEqual([
        'point-1',
        'point-4',
        'point-6',
        'point-8',
        'point-10',
        'point-12'
      ])
    })

    it('keeps a three-tick selection anchored to the range endpoints and midpoint', () => {
      expect(selectXAxisTickKeys(buildDataPoints(10), 3)).toEqual([
        'point-1',
        'point-5',
        'point-10'
      ])
    })
  })
})
