import {
  addDays,
  addMonths,
  addWeeks,
  addYears,
  isValid,
  parseISO
} from 'date-fns'
import { fromZonedTime, toZonedTime } from 'date-fns-tz'
import { match } from 'ts-pattern'
import type { z } from 'zod'
import type { EmailDigestSchedulersSchema } from './entities'

type SchedulerSource = Pick<
  z.infer<typeof EmailDigestSchedulersSchema>,
  | 'frequency'
  | 'start_on'
  | 'timezone'
  | 'custom_days'
  | 'custom_interval'
  | 'custom_monthly_pattern'
  | 'custom_unit'
>

/**
 * Calculates the next scheduled send date from a scheduler configuration.
 *
 * Recurrence arithmetic is performed in the scheduler's local IANA timezone
 * so the configured local send time is preserved across DST boundaries.
 * The resulting local occurrence is then converted back to UTC for storage.
 *
 * `toZonedTime` projects a UTC instant into a plain Date whose **local**
 * getters (getFullYear, getMonth, …) reflect the scheduler's IANA timezone.
 * `fromZonedTime` is the inverse: it interprets a plain Date's local getters
 * as if they are in the scheduler timezone and returns the correct UTC instant.
 * `date-fns` arithmetic runs on the local-getter representation, so month/year
 * boundaries and DST transitions are handled correctly.
 */
export function calculateNextSendDate(params: {
  scheduler: SchedulerSource
  referenceDate?: Date | string
}): Date {
  const { scheduler } = params
  const { frequency, start_on } = scheduler
  const timezone = scheduler.timezone ?? 'UTC'

  const startDate = parseISO(start_on)

  if (!isValid(startDate)) {
    throw new Error(`Invalid ISO date-time value: ${start_on}`)
  }

  const referenceDate =
    typeof params.referenceDate === 'string'
      ? parseISO(params.referenceDate)
      : (params.referenceDate ?? new Date())

  if (!isValid(referenceDate)) {
    throw new Error(
      `Invalid reference date value: ${String(params.referenceDate)}`
    )
  }

  assertValidTimeZone(timezone)

  // toZonedTime returns a Date whose LOCAL getters reflect the scheduler timezone
  const startLocal = toZonedTime(startDate, timezone)
  const referenceLocal = toZonedTime(referenceDate, timezone)

  if (
    startDate > referenceDate &&
    shouldReturnStartDate(scheduler, startLocal)
  ) {
    return startDate
  }

  return match<string, Date>(frequency)
    .with('daily', () => {
      const n = Math.max(
        0,
        Math.floor(
          (referenceLocal.getTime() - startLocal.getTime()) /
            (1000 * 60 * 60 * 24)
        )
      )

      const next = fromZonedTime(
        addScheduleLocal(startLocal, n, addDays),
        timezone
      )

      return next <= referenceDate
        ? fromZonedTime(addScheduleLocal(startLocal, n + 1, addDays), timezone)
        : next
    })
    .with('weekly', () => {
      const n = Math.max(
        0,
        Math.floor(
          (referenceLocal.getTime() - startLocal.getTime()) /
            (1000 * 60 * 60 * 24 * 7)
        )
      )

      const next = fromZonedTime(
        addScheduleLocal(startLocal, n, addWeeks),
        timezone
      )

      return next <= referenceDate
        ? fromZonedTime(addScheduleLocal(startLocal, n + 1, addWeeks), timezone)
        : next
    })
    .with('monthly', () => {
      const n = Math.max(
        0,
        Math.floor(
          (referenceLocal.getFullYear() - startLocal.getFullYear()) * 12 +
            (referenceLocal.getMonth() - startLocal.getMonth())
        )
      )

      const next = fromZonedTime(
        addScheduleLocal(startLocal, n, addMonths),
        timezone
      )

      return next <= referenceDate
        ? fromZonedTime(
            addScheduleLocal(startLocal, n + 1, addMonths),
            timezone
          )
        : next
    })
    .with('quarterly', () => {
      const startMonth = startLocal.getMonth()

      const quarterMonths = [
        startMonth,
        (startMonth + 3) % 12,
        (startMonth + 6) % 12,
        (startMonth + 9) % 12
      ]

      for (const year of [
        referenceLocal.getFullYear(),
        referenceLocal.getFullYear() + 1
      ]) {
        for (const month of quarterMonths) {
          const monthsOffset =
            ((month - startMonth + 12) % 12) +
            (year - startLocal.getFullYear()) * 12

          const candidate = fromZonedTime(
            addScheduleLocal(startLocal, monthsOffset, addMonths),
            timezone
          )

          if (candidate > referenceDate) return candidate
        }
      }

      return fromZonedTime(addScheduleLocal(startLocal, 3, addMonths), timezone)
    })
    .with('yearly', () => {
      const n = Math.max(
        0,
        Math.floor(referenceLocal.getFullYear() - startLocal.getFullYear())
      )

      const next = fromZonedTime(
        addScheduleLocal(startLocal, n, addYears),
        timezone
      )

      return next <= referenceDate
        ? fromZonedTime(addScheduleLocal(startLocal, n + 1, addYears), timezone)
        : next
    })
    .with('custom', () => {
      const customUnit = getCustomScheduleUnit(scheduler)
      const intervalVal = scheduler.custom_interval ?? 1

      if (customUnit === 'week') {
        return calculateNextCustomWeeklyDate({
          startLocal,
          referenceLocal,
          referenceDate,
          timezone,
          selectedDays: scheduler.custom_days ?? [],
          customInterval: intervalVal
        })
      }

      if (scheduler.custom_monthly_pattern === 'dayOfWeek') {
        return calculateNextCustomMonthlyWeekdayDate({
          startLocal,
          referenceLocal,
          referenceDate,
          timezone,
          customInterval: intervalVal
        })
      }

      const elapsed =
        ((referenceLocal.getFullYear() - startLocal.getFullYear()) * 12 +
          (referenceLocal.getMonth() - startLocal.getMonth())) /
        intervalVal

      const n = Math.max(0, Math.floor(elapsed))
      const next = fromZonedTime(
        addScheduleLocal(startLocal, n * intervalVal, addMonths),
        timezone
      )

      return next <= referenceDate
        ? fromZonedTime(
            addScheduleLocal(startLocal, (n + 1) * intervalVal, addMonths),
            timezone
          )
        : next
    })
    .otherwise(() => startDate)
}

function shouldReturnStartDate(
  scheduler: SchedulerSource,
  startLocal: Date
): boolean {
  if (getCustomScheduleUnit(scheduler) !== 'week') {
    return true
  }

  return (scheduler.custom_days ?? []).includes(startLocal.getDay())
}

/**
 * Normalizes custom scheduler settings into either weekly or monthly handling.
 */
function getCustomScheduleUnit(scheduler: SchedulerSource): 'week' | 'month' {
  if (
    scheduler.custom_unit === 'week' ||
    (scheduler.custom_days?.length ?? 0) > 0
  ) {
    return 'week'
  }

  return 'month'
}

/**
 * Scans forward through candidate weekdays for custom weekly schedules.
 */
function calculateNextCustomWeeklyDate(params: {
  startLocal: Date
  referenceLocal: Date
  referenceDate: Date
  timezone: string
  selectedDays: number[]
  customInterval: number
}): Date {
  const {
    startLocal,
    referenceLocal,
    referenceDate,
    timezone,
    selectedDays,
    customInterval
  } = params

  if (selectedDays.length === 0) {
    throw new Error('Custom weekly schedules require at least one custom day')
  }

  const sortedDays = [...new Set(selectedDays)].sort(
    (left, right) => left - right
  )
  const dayMs = 1000 * 60 * 60 * 24
  const startOffset = Math.max(
    0,
    Math.floor((referenceLocal.getTime() - startLocal.getTime()) / dayMs)
  )
  const maxOffset = startOffset + customInterval * 7 + 7

  for (let dayOffset = startOffset; dayOffset <= maxOffset; dayOffset++) {
    const candidateLocal = addScheduleLocal(startLocal, dayOffset, addDays)

    if (Math.floor(dayOffset / 7) % customInterval !== 0) {
      continue
    }

    if (!sortedDays.includes(candidateLocal.getDay())) {
      continue
    }

    const candidateUtc = fromZonedTime(candidateLocal, timezone)

    if (candidateUtc > referenceDate) {
      return candidateUtc
    }
  }

  throw new Error('Failed to compute next custom weekly send date')
}

/**
 * Resolves custom monthly schedules that recur on the nth weekday pattern.
 */
function calculateNextCustomMonthlyWeekdayDate(params: {
  startLocal: Date
  referenceLocal: Date
  referenceDate: Date
  timezone: string
  customInterval: number
}): Date {
  const {
    startLocal,
    referenceLocal,
    referenceDate,
    timezone,
    customInterval
  } = params

  const originalWeekOfMonth = Math.ceil(startLocal.getDate() / 7)
  const originalWeekday = startLocal.getDay()
  let intervalIndex = Math.max(
    0,
    Math.floor(
      ((referenceLocal.getFullYear() - startLocal.getFullYear()) * 12 +
        (referenceLocal.getMonth() - startLocal.getMonth())) /
        customInterval
    )
  )

  // Loop forward up to 120 attempts to find the next valid occurrence.
  // Starting from the computed intervalIndex, we should find a match within
  // a small number of increments (typically 1-2).
  for (let attempts = 0; attempts < 120; attempts++) {
    const candidateLocal = getNthWeekdayOccurrence({
      startLocal,
      monthsOffset: intervalIndex * customInterval,
      weekOfMonth: originalWeekOfMonth,
      weekday: originalWeekday
    })
    const candidateUtc = fromZonedTime(candidateLocal, timezone)

    if (candidateUtc > referenceDate) {
      return candidateUtc
    }

    intervalIndex++
  }

  throw new Error('Failed to compute next custom monthly weekday send date')
}

/**
 * Builds the nth weekday occurrence within a target month while preserving time.
 */
function getNthWeekdayOccurrence(params: {
  startLocal: Date
  monthsOffset: number
  weekOfMonth: number
  weekday: number
}): Date {
  const { startLocal, monthsOffset, weekOfMonth, weekday } = params
  const targetMonthLocal = addScheduleLocal(startLocal, monthsOffset, addMonths)
  const year = targetMonthLocal.getFullYear()
  const month = targetMonthLocal.getMonth()
  // Use UTC date construction to count weekdays; these are calendar-only values
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
  const matchingDays: number[] = []

  for (let day = 1; day <= daysInMonth; day++) {
    if (new Date(Date.UTC(year, month, day)).getUTCDay() === weekday) {
      matchingDays.push(day)
    }
  }

  const targetDay =
    matchingDays[Math.min(weekOfMonth - 1, matchingDays.length - 1)]

  // Return a plain Date with LOCAL getters = scheduler-local values,
  // which fromZonedTime can interpret as the correct local time.
  return new Date(
    year,
    month,
    targetDay,
    startLocal.getHours(),
    startLocal.getMinutes(),
    startLocal.getSeconds(),
    startLocal.getMilliseconds()
  )
}

/**
 * Validates the configured IANA timezone before recurrence calculations run.
 */
function assertValidTimeZone(timeZone: string): void {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone }).format(new Date())
  } catch {
    throw new Error(`Invalid IANA timezone value: ${timeZone}`)
  }
}

/**
 * Applies date-fns arithmetic to a scheduler-local Date (one whose LOCAL
 * getters reflect the scheduler timezone, as returned by `toZonedTime`).
 *
 * `date-fns` arithmetic functions work correctly on local getters. Because
 * `toZonedTime` ensures the local getters already represent the scheduler
 * timezone, we can feed the result directly into `date-fns` without any
 * extra timezone conversion. The returned Date's local getters likewise
 * reflect the post-arithmetic scheduler-local value, ready for `fromZonedTime`.
 */
function addScheduleLocal(
  date: Date,
  amount: number,
  addFn: typeof addDays | typeof addWeeks | typeof addMonths | typeof addYears
): Date {
  return addFn(date, amount)
}
