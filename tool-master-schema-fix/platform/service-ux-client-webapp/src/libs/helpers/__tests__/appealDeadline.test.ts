import { describe, expect, it } from 'vitest'
import {
  APPEAL_URGENT_DAYS_THRESHOLD,
  formatAppealDueDate,
  isAppealDeadlineUrgent,
  resolveAppealDueDate
} from '../appealDeadline'

describe('appealDeadline helpers', () => {
  const currentDate = new Date(2026, 0, 10)

  describe('resolveAppealDueDate', () => {
    it('returns null for missing or invalid day values', () => {
      expect(resolveAppealDueDate(null, currentDate)).toBeNull()
      expect(resolveAppealDueDate(undefined, currentDate)).toBeNull()
      expect(resolveAppealDueDate(Number.NaN, currentDate)).toBeNull()
    })

    it('adds days to the provided current date', () => {
      const dueDate = resolveAppealDueDate(5, currentDate)

      expect(dueDate).not.toBeNull()
      expect(dueDate?.getTime()).toBe(new Date(2026, 0, 15).getTime())
    })

    it('supports overdue dates with negative day values', () => {
      const dueDate = resolveAppealDueDate(-2, currentDate)

      expect(dueDate).not.toBeNull()
      expect(dueDate?.getTime()).toBe(new Date(2026, 0, 8).getTime())
    })
  })

  describe('formatAppealDueDate', () => {
    it('returns null for invalid day values', () => {
      expect(formatAppealDueDate(null, 'en-US', currentDate)).toBeNull()
      expect(formatAppealDueDate(undefined, 'en-US', currentDate)).toBeNull()
      expect(formatAppealDueDate(Number.NaN, 'en-US', currentDate)).toBeNull()
    })

    it('formats the due date using the provided locale', () => {
      const formatted = formatAppealDueDate(5, 'en-US', currentDate)

      expect(formatted).toBe(new Date(2026, 0, 15).toLocaleDateString('en-US'))
    })
  })

  describe('isAppealDeadlineUrgent', () => {
    it('returns true only for values below the configured threshold', () => {
      expect(isAppealDeadlineUrgent(APPEAL_URGENT_DAYS_THRESHOLD - 1)).toBe(
        true
      )
      expect(isAppealDeadlineUrgent(APPEAL_URGENT_DAYS_THRESHOLD)).toBe(false)
      expect(isAppealDeadlineUrgent(APPEAL_URGENT_DAYS_THRESHOLD + 3)).toBe(
        false
      )
    })

    it('returns false for invalid day values', () => {
      expect(isAppealDeadlineUrgent(null)).toBe(false)
      expect(isAppealDeadlineUrgent(undefined)).toBe(false)
      expect(isAppealDeadlineUrgent(Number.NaN)).toBe(false)
    })
  })
})
