import { describe, expect, it } from 'vitest'
import {
  defaultTab,
  isOnGivenTabs,
  isValidTab,
  type ValidTab,
  validTabs
} from '.'

describe('ClaimFlowRoute Tabs Helpers', () => {
  describe('Constants', () => {
    it('should have valid tabs with overview as default', () => {
      expect(validTabs.length).greaterThan(0)
      expect(defaultTab).toBe('overview')
      expect(validTabs[0]).toBe('overview')
    })
  })

  describe('isValidTab', () => {
    it('should validate all valid tabs', () => {
      validTabs.forEach(tab => {
        expect(isValidTab(tab)).toBe(true)
      })
    })

    it('should reject invalid inputs', () => {
      expect(isValidTab('invalid')).toBe(false)
      expect(isValidTab('')).toBe(false)
      expect(isValidTab(undefined)).toBe(false)
      expect(isValidTab(null as any)).toBe(false)
    })
  })

  describe('isOnGivenTabs', () => {
    it('should find tab in array', () => {
      expect(isOnGivenTabs(['overview', 'services'], 'overview')).toBe(true)
      expect(isOnGivenTabs(['overview', 'services'], 'log')).toBe(false)
    })

    it('should handle empty array', () => {
      expect(isOnGivenTabs([], 'overview')).toBe(false)
    })
  })

  describe('ValidTab type', () => {
    it('should work with ValidTab type assignments', () => {
      const tab: ValidTab = 'overview'
      expect(isValidTab(tab)).toBe(true)
      expect(isOnGivenTabs(['services'], tab)).toBe(false)

      // Test that all validTabs entries are ValidTab type compatible
      const allTabs: ValidTab[] = [...validTabs]
      expect(allTabs).toHaveLength(validTabs.length)

      // Test invalid tab
      // @ts-expect-error
      const invalidTab: ValidTab = 'badtab'
      expect(isValidTab(invalidTab)).toBe(false)
    })
  })
})
