import { describe, expect, it } from 'vitest'
import { dateUtils } from './index'

describe('dateUtils', () => {
  describe('toYYYYMMDD', () => {
    it('should format a Date object into a YYYY-MM-DD string', () => {
      const date = new Date('2024-01-02T00:00:00.000Z')
      const expected = '2024-01-02'
      const result = dateUtils.toYYYYMMDD(date)
      expect(result).toBe(expected)
    })

    it('should correctly pad single-digit months and days', () => {
      const date = new Date('2024-03-04T00:00:00.000Z')
      const expected = '2024-03-04'
      const result = dateUtils.toYYYYMMDD(date)
      expect(result).toBe(expected)
    })

    it('should handle the end of the year correctly', () => {
      const date = new Date('2023-12-31T00:00:00.000Z')
      const expected = '2023-12-31'
      const result = dateUtils.toYYYYMMDD(date)
      expect(result).toBe(expected)
    })
  })
})
