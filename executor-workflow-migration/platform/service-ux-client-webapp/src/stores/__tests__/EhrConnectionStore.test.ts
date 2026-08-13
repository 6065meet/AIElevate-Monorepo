import { beforeEach, describe, expect, it } from 'vitest'
import { createTestContext } from '@/src/test/createTestContext'
import { EhrConnectionStore } from '../EhrConnectionStore'

describe('EhrConnectionStore', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  describe('static methods', () => {
    it('should generate valid time values in 30-minute intervals', () => {
      const timeValues = EhrConnectionStore.generateValidTimeValues()

      expect(timeValues).toHaveLength(48) // 24 hours * 2 (30-minute intervals)
      expect(timeValues[0]).toBe('00:00')
      expect(timeValues[1]).toBe('00:30')
      expect(timeValues[2]).toBe('01:00')
      expect(timeValues[47]).toBe('23:30')
    })

    it('should validate and normalize time values correctly', () => {
      expect(EhrConnectionStore.validateAndNormalizeTime('12:30')).toBe('12:30')
      expect(EhrConnectionStore.validateAndNormalizeTime('12:30:00')).toBe(
        '12:30'
      )
      expect(EhrConnectionStore.validateAndNormalizeTime('12:45')).toBe('00:00') // Invalid 45 minutes
      expect(EhrConnectionStore.validateAndNormalizeTime('')).toBe('00:00')
      expect(EhrConnectionStore.validateAndNormalizeTime('invalid')).toBe(
        '00:00'
      )
    })

    it('should generate time options with display format', () => {
      const options = EhrConnectionStore.generateTimeOptions('en')

      expect(options).toHaveLength(48)
      expect(options[0]).toEqual({
        value: '00:00',
        display: expect.any(String)
      })
      expect(options[1]).toEqual({
        value: '00:30',
        display: expect.any(String)
      })
    })
  })

  describe('store configuration', () => {
    it('should have default column reordering enabled', () => {
      const { ehrConnectionStore } = testContext.createStores()
      expect(ehrConnectionStore.isColumnReorderingEnabled).toBe(true)
    })

    it('should allow setting column reordering configuration', () => {
      const { ehrConnectionStore } = testContext.createStores()

      ehrConnectionStore.setColumnReorderingEnabled(false)
      expect(ehrConnectionStore.isColumnReorderingEnabled).toBe(false)

      ehrConnectionStore.setColumnReorderingEnabled(true)
      expect(ehrConnectionStore.isColumnReorderingEnabled).toBe(true)
    })

    it('should return store configuration', () => {
      const { ehrConnectionStore } = testContext.createStores()

      const config = ehrConnectionStore.storeConfig
      expect(config).toEqual({ enableColumnReordering: true })
    })
  })
})
