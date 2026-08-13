import { describe, expect, it } from 'vitest'
import { calculateNextSendDate } from '../nextSendDate'

describe('calculateNextSendDate', () => {
  it('keeps the original schedule anchor when advancing from a later reference date', () => {
    const scheduler = {
      frequency: 'monthly' as const,
      start_on: '2026-01-30T21:15:12.242Z'
    }

    const first = calculateNextSendDate({
      scheduler,
      referenceDate: '2026-05-04T00:00:00.000Z'
    })

    const second = calculateNextSendDate({
      scheduler,
      referenceDate: first
    })

    const third = calculateNextSendDate({
      scheduler,
      referenceDate: second
    })

    expect(first.toISOString()).toBe('2026-05-30T21:15:12.242Z')
    expect(second.toISOString()).toBe('2026-06-30T21:15:12.242Z')
    expect(third.toISOString()).toBe('2026-07-30T21:15:12.242Z')
  })

  it('preserves the configured local hour across DST transitions when timezone is provided', () => {
    const next = calculateNextSendDate({
      scheduler: {
        frequency: 'daily',
        start_on: '2026-03-07T14:00:00.000Z',
        timezone: 'America/New_York'
      },
      referenceDate: '2026-03-08T15:00:00.000Z'
    })

    expect(next.toISOString()).toBe('2026-03-09T13:00:00.000Z')
    expect(
      new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/New_York',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23'
      }).format(next)
    ).toBe('09:00')
  })

  it('uses the scheduler timezone calendar instead of raw UTC month boundaries', () => {
    const next = calculateNextSendDate({
      scheduler: {
        frequency: 'monthly',
        start_on: '2026-02-01T07:30:00.000Z',
        timezone: 'America/Los_Angeles'
      },
      referenceDate: '2026-03-01T06:00:00.000Z'
    })

    expect(next.toISOString()).toBe('2026-03-01T07:30:00.000Z')
  })

  it('uses custom weekly weekdays instead of plain weekly intervals', () => {
    const next = calculateNextSendDate({
      scheduler: {
        frequency: 'custom',
        start_on: '2026-02-17T14:30:00.000Z',
        custom_days: [1, 3, 5]
      },
      referenceDate: '2026-02-16T00:00:00.000Z'
    })

    expect(next.toISOString()).toBe('2026-02-18T14:30:00.000Z')
  })

  it('uses custom monthly weekday patterns instead of plain month increments', () => {
    const next = calculateNextSendDate({
      scheduler: {
        frequency: 'custom',
        start_on: '2026-02-18T16:30:00.000Z',
        custom_monthly_pattern: 'dayOfWeek',
        custom_unit: 'month'
      },
      referenceDate: '2026-03-19T00:00:00.000Z'
    })

    expect(next.toISOString()).toBe('2026-04-15T16:30:00.000Z')
  })
})
