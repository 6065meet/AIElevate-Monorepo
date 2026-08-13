import { describe, expect, it } from 'vitest'
import { calculateEmailDigestReportDateParams } from '../reportDateParams'

describe('calculateEmailDigestReportDateParams', () => {
  // QA scenario 1: Daily ignores larger historical gap
  it('daily: clamps to 1-day window even when previousDateSent gap is larger', () => {
    const result = calculateEmailDigestReportDateParams({
      scheduler: {
        frequency: 'daily',
        start_on: '2026-03-10T19:45:00.000Z'
      },
      nextSendDate: '2026-03-13T19:45:00.000Z',
      previousDateSent: '2026-03-10T19:45:13.415Z'
    })

    expect(result).toMatchObject({
      report_start_date: '2026-03-12T00:00:00Z',
      report_end_date: '2026-03-12T23:59:59Z',
      comparison_start_date: '2026-03-11T00:00:00Z',
      comparison_end_date: '2026-03-11T23:59:59Z'
    })
  })

  // QA scenario 2: Weekly fallback with no previousDateSent
  it('weekly: uses 7-day cadence fallback when no previousDateSent', () => {
    const result = calculateEmailDigestReportDateParams({
      scheduler: {
        frequency: 'weekly',
        start_on: '2026-03-01T19:45:00.000Z'
      },
      nextSendDate: '2026-03-16T19:45:00.000Z'
    })

    expect(result).toMatchObject({
      report_start_date: '2026-03-09T00:00:00Z',
      report_end_date: '2026-03-15T23:59:59Z',
      comparison_start_date: '2026-03-02T00:00:00Z',
      comparison_end_date: '2026-03-08T23:59:59Z'
    })
  })

  // QA scenario 3: Monthly uses calendar month boundary
  it('monthly: uses calendar month boundary from start_on day', () => {
    const result = calculateEmailDigestReportDateParams({
      scheduler: {
        frequency: 'monthly',
        start_on: '2026-04-03T10:00:00.000Z'
      },
      nextSendDate: '2026-05-03T10:00:00.000Z'
    })

    expect(result).toMatchObject({
      report_start_date: '2026-04-03T00:00:00Z',
      report_end_date: '2026-05-02T23:59:59Z',
      comparison_start_date: '2026-03-04T00:00:00Z',
      comparison_end_date: '2026-04-02T23:59:59Z'
    })
  })

  // QA scenario 4: Quarterly fallback is calendar-aware
  it('quarterly: uses calendar quarter boundary', () => {
    const result = calculateEmailDigestReportDateParams({
      scheduler: {
        frequency: 'quarterly',
        start_on: '2026-01-01T00:00:00.000Z'
      },
      nextSendDate: '2026-07-15T12:00:00.000Z'
    })

    expect(result).toMatchObject({
      report_start_date: '2026-04-15T00:00:00Z',
      report_end_date: '2026-07-14T23:59:59Z',
      comparison_start_date: '2026-01-14T00:00:00Z',
      comparison_end_date: '2026-04-14T23:59:59Z'
    })
  })

  // QA scenario 5: Yearly fallback around leap-year windows
  it('yearly: handles leap-year boundary correctly', () => {
    const result = calculateEmailDigestReportDateParams({
      scheduler: {
        frequency: 'yearly',
        start_on: '2024-02-29T09:00:00.000Z'
      },
      nextSendDate: '2025-03-01T09:00:00.000Z'
    })

    expect(result).toMatchObject({
      report_start_date: '2024-03-01T00:00:00Z',
      report_end_date: '2025-02-28T23:59:59Z',
      comparison_start_date: '2023-03-02T00:00:00Z',
      comparison_end_date: '2024-02-29T23:59:59Z'
    })
  })

  // QA scenario 6: Custom weekly interval
  it('custom weekly: uses interval-based week window', () => {
    const result = calculateEmailDigestReportDateParams({
      scheduler: {
        frequency: 'custom',
        custom_unit: 'week',
        custom_interval: 2,
        start_on: '2026-01-01T00:00:00.000Z'
      },
      nextSendDate: '2026-03-29T08:00:00.000Z'
    })

    expect(result).toMatchObject({
      report_start_date: '2026-03-15T00:00:00Z',
      report_end_date: '2026-03-28T23:59:59Z',
      comparison_start_date: '2026-03-01T00:00:00Z',
      comparison_end_date: '2026-03-14T23:59:59Z'
    })
  })

  // QA scenario 7: Custom monthly interval
  it('custom monthly: uses interval-based month window', () => {
    const result = calculateEmailDigestReportDateParams({
      scheduler: {
        frequency: 'custom',
        custom_unit: 'month',
        custom_interval: 2,
        start_on: '2026-01-01T00:00:00.000Z'
      },
      nextSendDate: '2026-05-15T08:00:00.000Z'
    })

    expect(result).toMatchObject({
      report_start_date: '2026-03-15T00:00:00Z',
      report_end_date: '2026-05-14T23:59:59Z',
      comparison_start_date: '2026-01-13T00:00:00Z',
      comparison_end_date: '2026-03-14T23:59:59Z'
    })
  })

  // QA scenario 8: previousDateSent is capped to cadence window
  it('previousDateSent is capped to the configured cadence window', () => {
    const result = calculateEmailDigestReportDateParams({
      scheduler: {
        frequency: 'weekly',
        start_on: '2026-01-01T00:00:00.000Z'
      },
      nextSendDate: '2026-03-20T12:00:00.000Z',
      previousDateSent: '2026-03-10T12:00:00.000Z'
    })

    expect(result).toMatchObject({
      report_start_date: '2026-03-13T00:00:00Z',
      report_end_date: '2026-03-19T23:59:59Z',
      comparison_start_date: '2026-03-06T00:00:00Z',
      comparison_end_date: '2026-03-12T23:59:59Z'
    })
  })

  // QA scenario 9: Historical window reused when it matches cadence
  it('reuses historical window when it matches scheduler cadence', () => {
    const result = calculateEmailDigestReportDateParams({
      scheduler: {
        frequency: 'weekly',
        start_on: '2026-01-01T00:00:00.000Z'
      },
      previousReportDateParams: {
        report_start_date: '2026-03-02T00:00:00Z',
        report_end_date: '2026-03-08T23:59:59Z',
        comparison_start_date: '2026-02-23T00:00:00Z',
        comparison_end_date: '2026-03-01T23:59:59Z'
      },
      nextSendDate: '2026-03-16T12:00:00.000Z'
    })

    expect(result).toMatchObject({
      report_start_date: '2026-03-09T00:00:00Z',
      report_end_date: '2026-03-15T23:59:59Z',
      comparison_start_date: '2026-03-02T00:00:00Z',
      comparison_end_date: '2026-03-08T23:59:59Z'
    })
  })

  // QA scenario 10: Historical window ignored when stale/mismatched
  it('ignores historical window when mismatched with scheduler cadence', () => {
    const result = calculateEmailDigestReportDateParams({
      scheduler: {
        frequency: 'weekly',
        start_on: '2026-02-25T00:00:00.000Z'
      },
      previousReportDateParams: {
        report_start_date: '2026-02-25T00:00:00Z',
        report_end_date: '2026-03-26T23:59:59Z',
        comparison_start_date: '2026-01-26T00:00:00Z',
        comparison_end_date: '2026-02-24T23:59:59Z'
      },
      nextSendDate: '2026-03-26T21:00:00.000Z'
    })

    expect(result).toMatchObject({
      report_start_date: '2026-03-19T00:00:00Z',
      report_end_date: '2026-03-25T23:59:59Z',
      comparison_start_date: '2026-03-12T00:00:00Z',
      comparison_end_date: '2026-03-18T23:59:59Z'
    })
  })

  // QA scenario 11: first cycle still honors cadence when start_on is recent
  it('uses cadence window even when start_on is later than fallback start', () => {
    const result = calculateEmailDigestReportDateParams({
      scheduler: {
        frequency: 'weekly',
        start_on: '2026-03-14T09:00:00.000Z'
      },
      nextSendDate: '2026-03-16T09:00:00.000Z'
    })

    expect(result).toMatchObject({
      report_start_date: '2026-03-09T00:00:00Z',
      report_end_date: '2026-03-15T23:59:59Z',
      comparison_start_date: '2026-03-02T00:00:00Z',
      comparison_end_date: '2026-03-08T23:59:59Z'
    })
  })

  // QA scenario 12: First-cycle edge: nextSendDate equals start_on
  it('first cycle: nextSendDate equals start_on still uses full cadence window', () => {
    const result = calculateEmailDigestReportDateParams({
      scheduler: {
        frequency: 'monthly',
        start_on: '2026-04-03T10:00:00.000Z'
      },
      nextSendDate: '2026-04-03T10:00:00.000Z'
    })

    expect(result).toMatchObject({
      report_start_date: '2026-03-03T00:00:00Z',
      report_end_date: '2026-04-02T23:59:59Z',
      comparison_start_date: '2026-01-31T00:00:00Z',
      comparison_end_date: '2026-03-02T23:59:59Z'
    })
  })

  // QA scenario 13: Invalid nextSendDate format
  it('throws on invalid nextSendDate', () => {
    expect(() =>
      calculateEmailDigestReportDateParams({
        scheduler: {
          frequency: 'weekly',
          start_on: '2026-03-01T00:00:00.000Z'
        },
        nextSendDate: 'not-a-date'
      })
    ).toThrow('Invalid ISO date-time value')
  })

  // QA scenario 14: Invalid scheduler start_on format
  it('throws on invalid start_on', () => {
    expect(() =>
      calculateEmailDigestReportDateParams({
        scheduler: {
          frequency: 'weekly',
          start_on: 'not-a-date'
        },
        nextSendDate: '2026-03-16T00:00:00.000Z'
      })
    ).toThrow('Invalid ISO date-time value')
  })

  // QA scenario 15: UTC boundary normalization
  it('all dates use full-day UTC boundaries (T00:00:00Z / T23:59:59Z)', () => {
    const result = calculateEmailDigestReportDateParams({
      scheduler: {
        frequency: 'weekly',
        start_on: '2026-01-01T00:00:00.000Z'
      },
      nextSendDate: '2026-03-16T19:45:00.000Z'
    })

    expect(result.report_start_date).toMatch(/T00:00:00Z$/)
    expect(result.report_end_date).toMatch(/T23:59:59Z$/)
    expect(result.comparison_start_date).toMatch(/T00:00:00Z$/)
    expect(result.comparison_end_date).toMatch(/T23:59:59Z$/)
  })

  it('comparison period is always contiguous and same length as report period', () => {
    const result = calculateEmailDigestReportDateParams({
      scheduler: {
        frequency: 'monthly',
        start_on: '2026-01-15T00:00:00.000Z'
      },
      nextSendDate: '2026-03-15T00:00:00.000Z'
    })

    const toMidnightUtc = (isoDate: string) =>
      new Date(`${isoDate.slice(0, 10)}T00:00:00Z`).getTime()

    const requireDate = (value: string | undefined, field: string): string => {
      if (!value) {
        throw new Error(`Expected ${field} to be defined`)
      }

      return value
    }

    const reportStart = toMidnightUtc(
      requireDate(result.report_start_date, 'report_start_date')
    )
    const reportEnd = toMidnightUtc(
      requireDate(result.report_end_date, 'report_end_date')
    )
    const compStart = toMidnightUtc(
      requireDate(result.comparison_start_date, 'comparison_start_date')
    )
    const compEnd = toMidnightUtc(
      requireDate(result.comparison_end_date, 'comparison_end_date')
    )

    const dayMs = 86_400_000
    const reportDays = (reportEnd - reportStart) / dayMs + 1
    const compDays = (compEnd - compStart) / dayMs + 1

    // Same length
    expect(compDays).toBe(reportDays)

    // Comparison ends the day before report starts
    expect(compEnd + dayMs).toBe(reportStart)
  })
})
