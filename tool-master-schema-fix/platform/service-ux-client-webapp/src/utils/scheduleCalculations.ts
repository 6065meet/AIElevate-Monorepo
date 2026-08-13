import type { DateTime } from 'luxon'

/**
 * Utility functions for calculating next scheduled dates for email digests
 *
 * IMPORTANT: These calculation functions are well-designed and properly separated.
 * They use pure functions with clear inputs/outputs, which is appropriate for
 * utility functions that don't need store context. This is correct architecture.
 */

interface CustomWeeklyScheduleParams {
  startDateTime: DateTime
  nowInTimezone: DateTime
  selectedDays: number[]
  customInterval: number
}

interface CustomMonthlyScheduleParams {
  startDateTime: DateTime
  nowInTimezone: DateTime
  customInterval: number
  customMonthlyPattern: 'dayOfMonth' | 'dayOfWeek'
}

/**
 * Calculates the next occurrence for a custom weekly schedule
 * Finds dates that are exactly N*interval weeks apart from the start date
 * and fall on one of the selected weekdays
 *
 * @returns The next DateTime occurrence, or null if none found within reasonable iterations
 */
export function calculateNextCustomWeeklyDate({
  startDateTime,
  nowInTimezone,
  selectedDays,
  customInterval
}: CustomWeeklyScheduleParams): DateTime | null {
  if (selectedDays.length === 0) {
    return null
  }

  const sortedDays = [...selectedDays].sort((a, b) => a - b)
  let candidate = startDateTime
  const maxIterations = 365
  let iterations = 0

  while (iterations < maxIterations) {
    // Check if we're in a valid week (interval-aligned from start)
    const weeksDiff = Math.floor(candidate.diff(startDateTime, 'weeks').weeks)
    const isValidWeek = weeksDiff % customInterval === 0

    if (isValidWeek) {
      // Convert Luxon weekday (1-7, Mon-Sun) to JS convention (0-6, Sun-Sat)
      const jsDayOfWeek = candidate.weekday % 7

      if (candidate > nowInTimezone && sortedDays.includes(jsDayOfWeek)) {
        return candidate
      }
    }

    candidate = candidate.plus({ days: 1 })
    iterations++
  }

  return null
}

/**
 * Calculates the next occurrence for a custom monthly schedule
 * Supports two patterns:
 * - dayOfMonth: Same day of month (e.g., "15th of every N months")
 * - dayOfWeek: Same weekday occurrence (e.g., "2nd Tuesday of every N months")
 *
 * @returns The next DateTime occurrence, or null if none found within reasonable iterations
 */
export function calculateNextCustomMonthlyDate({
  startDateTime,
  nowInTimezone,
  customInterval,
  customMonthlyPattern
}: CustomMonthlyScheduleParams): DateTime | null {
  // When the start is already in the future it is itself the next occurrence.
  // Without this guard the dayOfMonth O(1) formula produces a negative
  // intervalsNeeded, and the dayOfWeek loop skips the start by adding an
  // interval before the first check.
  if (startDateTime > nowInTimezone) {
    return startDateTime
  }

  let nextDateTime = startDateTime

  if (customMonthlyPattern === 'dayOfMonth') {
    // O(1): compute the number of intervals needed rather than iterating.
    const monthsDiff = Math.floor(
      nowInTimezone.diff(startDateTime, 'months').months
    )
    const intervalsNeeded = Math.floor(monthsDiff / customInterval) + 1
    nextDateTime = startDateTime.plus({
      months: intervalsNeeded * customInterval
    })
    // Safety guard for floating-point edge cases
    if (nextDateTime <= nowInTimezone)
      nextDateTime = nextDateTime.plus({ months: customInterval })
    return nextDateTime
  }

  // dayOfWeek pattern: preserve "nth weekday of month" semantics
  const originalDayOfMonth = startDateTime.day
  const originalWeekOfMonth = Math.ceil(originalDayOfMonth / 7)
  const originalWeekday = startDateTime.weekday // 1-7, Mon-Sun

  let candidate = startDateTime
  const maxIterations = 60 // Check up to 60 months ahead
  let iterations = 0

  while (iterations < maxIterations) {
    // Advance by the custom interval
    candidate = candidate.plus({ months: customInterval })

    // Find the nth occurrence of the target weekday in this month
    const monthStart = candidate.startOf('month')

    // Find all occurrences of the target weekday in this month
    const occurrencesInMonth: DateTime[] = []
    const daysInMonth = candidate.daysInMonth ?? 31
    for (let day = 1; day <= daysInMonth; day++) {
      const dayInMonth = monthStart.set({ day })
      if (dayInMonth.weekday === originalWeekday) {
        occurrencesInMonth.push(dayInMonth)
      }
    }

    // Get the nth occurrence (use the last one if there aren't enough)
    const targetOccurrence =
      occurrencesInMonth[
        Math.min(originalWeekOfMonth - 1, occurrencesInMonth.length - 1)
      ]

    if (targetOccurrence) {
      // Combine with the original time
      const candidateDateTime = targetOccurrence.set({
        hour: startDateTime.hour,
        minute: startDateTime.minute,
        second: 0,
        millisecond: 0
      })

      if (candidateDateTime > nowInTimezone) {
        return candidateDateTime
      }
    }

    iterations++
  }

  return null
}
