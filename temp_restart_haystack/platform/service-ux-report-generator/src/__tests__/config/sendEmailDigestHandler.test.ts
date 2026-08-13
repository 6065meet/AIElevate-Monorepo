import { calculateReportDateParams } from '@/src/config/cronJobs/sendEmailDigestHandler'

describe('calculateReportDateParams', () => {
  it('daily: uses prior-day report window and previous-day comparison window', () => {
    const result = calculateReportDateParams({
      scheduler: {
        frequency: 'daily'
      },
      nextSendDate: '2026-03-13T19:45:00.000Z',
      previousDateSent: '2026-03-12T19:45:13.415Z'
    })

    expect(result).toMatchObject({
      report_start_date: '2026-03-12T00:00:00Z',
      report_end_date: '2026-03-12T23:59:59Z',
      comparison_start_date: '2026-03-11T00:00:00Z',
      comparison_end_date: '2026-03-11T23:59:59Z'
    })
  })

  it('daily: remains single-day even when previousDateSent is more than one day earlier', () => {
    const result = calculateReportDateParams({
      scheduler: {
        frequency: 'daily'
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

  it('weekly: computes 7-day report window and previous 7-day comparison window', () => {
    const result = calculateReportDateParams({
      scheduler: {
        frequency: 'weekly'
      },
      nextSendDate: '2026-03-16T19:45:00.000Z',
      previousDateSent: '2026-03-09T19:45:13.415Z'
    })

    expect(result).toMatchObject({
      report_start_date: '2026-03-09T00:00:00Z',
      report_end_date: '2026-03-15T23:59:59Z',
      comparison_start_date: '2026-03-02T00:00:00Z',
      comparison_end_date: '2026-03-08T23:59:59Z'
    })
  })

  it('uses frequency fallback when previousDateSent is missing', () => {
    const result = calculateReportDateParams({
      scheduler: {
        frequency: 'weekly'
      },
      nextSendDate: '2026-03-16T19:45:00.000Z'
    })

    expect(result.report_start_date).toBe('2026-03-09T00:00:00Z')
    expect(result.comparison_start_date).toBe('2026-03-02T00:00:00Z')
    expect(result.comparison_end_date).toBe('2026-03-08T23:59:59Z')
  })

  it('uses scheduler cadence when historical window conflicts with scheduler frequency', () => {
    const result = calculateReportDateParams({
      scheduler: {
        frequency: 'daily'
      },
      previousReportDateParams: {
        report_start_date: '2026-03-03T10:00:00.000Z',
        report_end_date: '2026-03-09T22:30:00.000Z'
      },
      nextSendDate: '2026-03-16T19:45:00.000Z',
      previousDateSent: '2026-03-15T19:45:13.415Z'
    })

    expect(result).toMatchObject({
      report_start_date: '2026-03-15T00:00:00Z',
      report_end_date: '2026-03-15T23:59:59Z',
      comparison_start_date: '2026-03-14T00:00:00Z',
      comparison_end_date: '2026-03-14T23:59:59Z'
    })
  })

  it('weekly: ignores stale 30-day historical params when no previous send exists', () => {
    const result = calculateReportDateParams({
      scheduler: {
        frequency: 'weekly'
      },
      previousReportDateParams: {
        report_start_date: '2026-02-25T00:00:00.000Z',
        report_end_date: '2026-03-26T23:59:59.000Z'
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
})
