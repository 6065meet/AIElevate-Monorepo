import { beforeEach, describe, expect, it } from 'vitest'
import type { I18nHelpers } from '@/src/libs/i18n/i18nHelpers'
import { createTestContext } from '@/src/test/createTestContext'

describe('i18nHelpers', () => {
  const testContext = createTestContext()
  let i18nHelpers: I18nHelpers
  // Use UTC timestamp to ensure consistent timezone handling
  // 18:30 UTC = 14:30 EDT (America/New_York in April)
  const testDate = new Date('2025-04-17T18:30:00Z')

  beforeEach(() => {
    testContext.restoreAll()
    const environment = testContext.createEnvironment()
    i18nHelpers = environment.i18n.i18nHelpers
  })

  it('should translate a string', () => {
    const value = i18nHelpers.t('document.title', {
      pageTitle: 'Claims flow'
    })

    expect(value).toBe('Revenue Recovery - Claims flow')
  })

  describe('Pluralization', () => {
    it('should handle plural', () => {
      const case1 = i18nHelpers.tPlural('common.pager.pageDescription', {
        count: 1,
        start: 0,
        end: 1,
        item: 'item',
        items: 'items'
      })

      expect(case1).toBe('0-1 of 1 Total item')

      const case2 = i18nHelpers.tPlural('common.pager.pageDescription', {
        count: 50,
        start: 0,
        end: 10,
        item: 'item',
        items: 'items'
      })

      expect(case2).toBe('0-10 of 50 Total items')
    })

    it('should use `_other` value if only defined', () => {
      const case1 = i18nHelpers.tPlural('common.units.count', {
        count: 1
      })

      expect(case1).toBe('1')

      const case2 = i18nHelpers.tPlural('common.units.days', {
        count: 0
      })

      expect(case2).toBe('0 days')
    })
  })

  describe('Date Formatters', () => {
    it('should format DATE_HUGE', () => {
      const result = i18nHelpers.t('test.date.huge', {
        date: testDate
      })

      expect(result).toBe('Thursday, April 17, 2025')
    })

    it('should format DATE_SHORT', () => {
      const result = i18nHelpers.t('test.date.short', {
        date: testDate
      })

      expect(result).toBe('4/17/2025')
    })

    it('should format DATE_MEDIUM', () => {
      const result = i18nHelpers.t('test.date.medium', {
        date: testDate
      })

      expect(result).toBe('Apr 17, 2025')
    })

    it('should format DATE_MEDIUM_NO_YEAR', () => {
      const result = i18nHelpers.t('test.date.mediumNoYear', {
        date: testDate
      })

      expect(result).toBe('Apr 17')
    })

    it('should format DATE_MONTH_SHORT_AND_YEAR', () => {
      const result = i18nHelpers.t('test.date.monthShortAndYear', {
        date: testDate
      })

      expect(result).toBe('Apr 2025')
    })

    it('should format DATE_MONTH_SHORT_ONLY', () => {
      const result = i18nHelpers.t('test.date.monthShortOnly', {
        date: testDate
      })

      expect(result).toBe('Apr')
    })

    it('should format DATE_NUMERIC', () => {
      const result = i18nHelpers.t('test.date.numeric', {
        date: testDate
      })

      expect(result).toBe('4/17/2025')
    })

    it('should format DATE_NUMERIC_2_DIGIT_YEAR', () => {
      const result = i18nHelpers.t('test.date.numericTwoDigitYear', {
        date: testDate
      })

      expect(result).toBe('04/17/25')
    })

    it('should format DATE_FULL', () => {
      const result = i18nHelpers.t('test.date.full', {
        date: testDate
      })

      expect(result).toBe('April 17, 2025')
    })

    it('should format DATE_YEAR', () => {
      const result = i18nHelpers.t('test.date.year', {
        date: testDate
      })

      expect(result).toBe('2025')
    })

    it('should format DATE_MONTH_AND_YEAR', () => {
      const result = i18nHelpers.t('test.date.monthAndYear', {
        date: testDate
      })

      expect(result).toBe('April 2025')
    })

    it('should format DATE_DAY_OF_MONTH', () => {
      const result = i18nHelpers.t('test.date.dayOfMonth', {
        date: testDate
      })

      expect(result).toBe('17')
    })

    it('should zero-pad DATE_DAY_OF_MONTH for single-digit days', () => {
      // Verifies that the 2-digit format produces a leading zero (e.g. "05" not "5")
      const singleDigitDayDate = new Date('2025-04-05T18:30:00Z')
      const result = i18nHelpers.t('test.date.dayOfMonth', {
        date: singleDigitDayDate
      })

      expect(result).toBe('05')
    })

    it('should format DATE_MONTH_AND_DAY_NUMERIC', () => {
      const result = i18nHelpers.t('test.date.monthAndDayNumeric', {
        date: testDate
      })

      expect(result).toBe('04/17')
    })

    it('should format DATETIME_SHORT', () => {
      const result = i18nHelpers.t('test.datetime.short', {
        date: testDate
      })

      expect(result).toBe('4/17/2025, 2:30 PM')
    })

    it('should format TIME_24_SIMPLE', () => {
      const result = i18nHelpers.t('test.time.simple24', {
        date: testDate
      })

      expect(result).toBe('14:30')
    })

    it('should format relative time', () => {
      const futureDate = new Date(Date.now() + 24 * 60 * 60 * 1000) // tomorrow
      const result = i18nHelpers.t('test.date.relative', {
        date: futureDate
      })

      expect(result).toMatch(/(in 1 day|tomorrow)/i)
    })
  })

  describe('String Formatters', () => {
    it('should format uppercase', () => {
      const result = i18nHelpers.t('test.string.uppercase', {
        text: 'hello world'
      })

      expect(result).toBe('HELLO WORLD')
    })

    it('should format lowercase', () => {
      const result = i18nHelpers.t('test.string.lowercase', {
        text: 'HELLO WORLD'
      })

      expect(result).toBe('hello world')
    })

    it('should format capitalize', () => {
      const result = i18nHelpers.t('test.string.capitalize', {
        text: 'hELLO wORLD'
      })

      expect(result).toBe('Hello world')
    })

    it('should handle empty strings in formatters', () => {
      const uppercaseResult = i18nHelpers.t('test.string.uppercase', {
        text: ''
      })
      const lowercaseResult = i18nHelpers.t('test.string.lowercase', {
        text: ''
      })
      const capitalizeResult = i18nHelpers.t('test.string.capitalize', {
        text: ''
      })

      expect(uppercaseResult).toBe('')
      expect(lowercaseResult).toBe('')
      expect(capitalizeResult).toBe('')
    })
  })

  describe('Helper Functions', () => {
    it('should check if translation key exists', () => {
      expect(i18nHelpers.exists('document.title')).toBe(true)
      expect(i18nHelpers.exists('nonexistent.key')).toBe(false)
    })

    it('should handle unsafe translation keys', () => {
      const result = i18nHelpers.tUnsafe('document.title', {
        pageTitle: 'Test Page'
      })
      expect(result).toBe('Revenue Recovery - Test Page')
    })

    it('should handle null/undefined interpolations gracefully', () => {
      const result = i18nHelpers.tUnsafe('test.string.uppercase', {
        text: null
      })
      expect(result).toBe('')
    })

    it('should handle NaN interpolations gracefully', () => {
      const result = i18nHelpers.tUnsafe('test.string.uppercase', {
        text: NaN
      })
      expect(result).toBe('')
    })
  })
})
