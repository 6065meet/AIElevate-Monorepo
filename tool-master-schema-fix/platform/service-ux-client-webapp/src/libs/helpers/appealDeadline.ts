import { DateTime } from 'luxon'
import { isNumber } from '@/src/utils/typeGuards'

export const APPEAL_URGENT_DAYS_THRESHOLD = 14

export function resolveAppealDueDate(
  daysUntilDue: number | null | undefined,
  currentDate: Date = new Date()
): Date | null {
  if (!isNumber(daysUntilDue)) {
    return null
  }

  const dueDate = new Date(currentDate)
  dueDate.setDate(dueDate.getDate() + daysUntilDue)

  return dueDate
}

export function resolveDaysUntilDueFromAppealDeadline(
  appealDeadline: string | null | undefined,
  currentDate: Date = new Date()
): number | null {
  if (!appealDeadline) {
    return null
  }

  const dueDate = DateTime.fromISO(appealDeadline, { zone: 'utc' })
  if (!dueDate.isValid) {
    return null
  }

  const today = DateTime.fromJSDate(currentDate, { zone: 'utc' }).startOf('day')
  const dueDateDay = dueDate.startOf('day')

  return Math.floor(dueDateDay.diff(today, 'days').days)
}

export function formatAppealDueDate(
  daysUntilDue: number | null | undefined,
  locale: string = 'en-US',
  currentDate: Date = new Date()
): string | null {
  const dueDate = resolveAppealDueDate(daysUntilDue, currentDate)

  if (!dueDate) {
    return null
  }

  return dueDate.toLocaleDateString(locale)
}

export function isAppealDeadlineUrgent(
  daysUntilDue: number | null | undefined
): boolean {
  if (!isNumber(daysUntilDue)) {
    return false
  }

  return daysUntilDue < APPEAL_URGENT_DAYS_THRESHOLD
}
