import { DateTime } from 'luxon'
import { describe, expect, it } from 'vitest'
import {
  createDateFieldsAdapter,
  createDateTimeFieldsAdapter,
  createDaysSinceAdapter,
  createDaysUntilDueAdapter,
  createNumericFieldsAdapter,
  createStatusFieldsAdapter,
  parseLocaleNumber,
  parseSearchDateRange,
  parseUnitCount,
  resolveSearchAlternatives,
  type SearchAdapter
} from './typedSearch'

// Mimics the en-US `common.unitsFull.days` output ("3 days" / "1 day").
const formatDays = (count: number): string => {
  const number = new Intl.NumberFormat('en-US').format(count)
  return `${number} ${Math.abs(count) === 1 ? 'day' : 'days'}`
}

describe('parseLocaleNumber', () => {
  it('parses plain and currency-formatted numbers (en-US)', () => {
    expect(parseLocaleNumber('75', 'en-US')).toBe(75)
    expect(parseLocaleNumber('75.00', 'en-US')).toBe(75)
    expect(parseLocaleNumber('$75.00', 'en-US')).toBe(75)
    expect(parseLocaleNumber('$1,500.50', 'en-US')).toBe(1500.5)
  })

  it('honors locale separators (de-DE)', () => {
    expect(parseLocaleNumber('1.234,56', 'de-DE')).toBe(1234.56)
    expect(parseLocaleNumber('1.234,56 €', 'de-DE')).toBe(1234.56)
  })

  it('rejects non-numeric terms (codes, dates, blanks)', () => {
    expect(parseLocaleNumber('G0396', 'en-US')).toBeUndefined()
    expect(parseLocaleNumber('06/15/2026', 'en-US')).toBeUndefined()
    expect(parseLocaleNumber('', 'en-US')).toBeUndefined()
  })
})

describe('parseSearchDateRange', () => {
  const FORMATS = undefined

  it('maps full / month / year terms to instant ranges (UTC zone)', () => {
    expect(parseSearchDateRange('06/15/2026', FORMATS, 'utc')).toEqual({
      gte: '2026-06-15T00:00:00.000Z',
      lt: '2026-06-16T00:00:00.000Z'
    })
    expect(parseSearchDateRange('06/2026', FORMATS, 'utc')).toEqual({
      gte: '2026-06-01T00:00:00.000Z',
      lt: '2026-07-01T00:00:00.000Z'
    })
    expect(parseSearchDateRange('2026', FORMATS, 'utc')).toEqual({
      gte: '2026-01-01T00:00:00.000Z',
      lt: '2027-01-01T00:00:00.000Z'
    })
    expect(parseSearchDateRange('12/31/2026', FORMATS, 'utc')).toEqual({
      gte: '2026-12-31T00:00:00.000Z',
      lt: '2027-01-01T00:00:00.000Z'
    })
  })

  it('shifts the instant range by the zone offset so it matches displayed dates', () => {
    // In a behind-UTC zone, "the 24th" spans 24T05:00Z .. 25T05:00Z, so a value
    // stored at 24T00:00Z (which displays as the 23rd locally) is NOT matched.
    expect(
      parseSearchDateRange('01/24/2025', FORMATS, 'America/New_York')
    ).toEqual({
      gte: '2025-01-24T05:00:00.000Z',
      lt: '2025-01-25T05:00:00.000Z'
    })
  })

  it('returns undefined for non-date / invalid terms', () => {
    expect(parseSearchDateRange('risk')).toBeUndefined()
    expect(parseSearchDateRange('13/2026')).toBeUndefined()
    expect(parseSearchDateRange('75')).toBeUndefined()
  })
})

describe('parseUnitCount (i18n affix inversion)', () => {
  it('parses singular/plural/negative unit terms regardless of spacing/case', () => {
    expect(parseUnitCount('30 days', formatDays, 'en-US')).toBe(30)
    expect(parseUnitCount('1 day', formatDays, 'en-US')).toBe(1)
    expect(parseUnitCount('-506 days', formatDays, 'en-US')).toBe(-506)
    expect(parseUnitCount('  30 DAYS ', formatDays, 'en-US')).toBe(30)
  })

  it('returns undefined for terms without the unit or with non-integer counts', () => {
    expect(parseUnitCount('30', formatDays, 'en-US')).toBeUndefined()
    expect(parseUnitCount('risk', formatDays, 'en-US')).toBeUndefined()
    expect(parseUnitCount('30.5 days', formatDays, 'en-US')).toBeUndefined()
  })
})

describe('built-in adapters', () => {
  const ctx = { locale: 'en-US', zone: 'utc' }

  it('numeric adapter emits exact-eq alternatives only for numeric terms', () => {
    const adapter = createNumericFieldsAdapter([
      'payment.billed_amount',
      'payment.paid_amount'
    ])
    expect(adapter.toAlternatives('$75.00', ctx)).toEqual([
      [{ field: 'payment.billed_amount', operator: 'eq', value: '75' }],
      [{ field: 'payment.paid_amount', operator: 'eq', value: '75' }]
    ])
    expect(adapter.toAlternatives('risk', ctx)).toEqual([])
  })

  it('date adapter emits a gte/lt instant-range alternative per field', () => {
    const adapter = createDateFieldsAdapter(['dates.start'])
    expect(adapter.toAlternatives('06/2026', ctx)).toEqual([
      [
        {
          field: 'dates.start',
          operator: 'gte',
          value: '2026-06-01T00:00:00.000Z'
        },
        {
          field: 'dates.start',
          operator: 'lt',
          value: '2026-07-01T00:00:00.000Z'
        }
      ]
    ])
    expect(adapter.toAlternatives('risk', ctx)).toEqual([])
  })
})

describe('createDaysUntilDueAdapter', () => {
  const now = DateTime.utc(2026, 6, 15)
  const adapter = createDaysUntilDueAdapter({
    field: 'dates.end',
    formatUnit: formatDays
  })

  it('maps "X days" to the single UTC day today + X on the underlying field', () => {
    expect(adapter.toAlternatives('30 days', { locale: 'en-US', now })).toEqual(
      [
        [
          { field: 'dates.end', operator: 'gte', value: '2026-07-15' },
          { field: 'dates.end', operator: 'lt', value: '2026-07-16' }
        ]
      ]
    )
  })

  it('handles negative days (overdue)', () => {
    const [alternative] = adapter.toAlternatives('-1 days', {
      locale: 'en-US',
      now
    })
    expect(alternative).toEqual([
      { field: 'dates.end', operator: 'gte', value: '2026-06-14' },
      { field: 'dates.end', operator: 'lt', value: '2026-06-15' }
    ])
  })

  it('ignores terms that are not unit-formatted', () => {
    expect(adapter.toAlternatives('75', { locale: 'en-US', now })).toEqual([])
  })
})

describe('createDaysSinceAdapter', () => {
  const now = DateTime.utc(2026, 6, 15)
  const adapter = createDaysSinceAdapter({
    field: 'checkin',
    formatUnit: formatDays
  })

  it('maps "X days" to the single UTC day today − X on the underlying field', () => {
    expect(adapter.toAlternatives('30 days', { locale: 'en-US', now })).toEqual(
      [
        [
          { field: 'checkin', operator: 'gte', value: '2026-05-16' },
          { field: 'checkin', operator: 'lt', value: '2026-05-17' }
        ]
      ]
    )
  })

  it('maps "0 days" to today', () => {
    const [alternative] = adapter.toAlternatives('0 days', {
      locale: 'en-US',
      now
    })
    expect(alternative).toEqual([
      { field: 'checkin', operator: 'gte', value: '2026-06-15' },
      { field: 'checkin', operator: 'lt', value: '2026-06-16' }
    ])
  })

  it('ignores terms that are not unit-formatted', () => {
    expect(adapter.toAlternatives('75', { locale: 'en-US', now })).toEqual([])
  })
})

describe('createDateTimeFieldsAdapter', () => {
  const ctx = { locale: 'en-US', zone: 'utc' }
  const adapter = createDateTimeFieldsAdapter(['user.lastSignIn'])

  it('matches a full date+time term to the displayed minute', () => {
    expect(adapter.toAlternatives('5/11/2026, 2:25 PM', ctx)).toEqual([
      [
        {
          field: 'user.lastSignIn',
          operator: 'gte',
          value: '2026-05-11T14:25:00.000Z'
        },
        {
          field: 'user.lastSignIn',
          operator: 'lt',
          value: '2026-05-11T14:26:00.000Z'
        }
      ]
    ])
  })

  it('matches a bare date term to the whole day', () => {
    expect(adapter.toAlternatives('5/11/2026', ctx)).toEqual([
      [
        {
          field: 'user.lastSignIn',
          operator: 'gte',
          value: '2026-05-11T00:00:00.000Z'
        },
        {
          field: 'user.lastSignIn',
          operator: 'lt',
          value: '2026-05-12T00:00:00.000Z'
        }
      ]
    ])
  })

  it('ignores terms that are neither a date nor a date+time', () => {
    expect(adapter.toAlternatives('risk', ctx)).toEqual([])
  })
})

describe('createStatusFieldsAdapter', () => {
  const ctx = { locale: 'en-US', zone: 'utc' }
  const adapter = createStatusFieldsAdapter([
    {
      field: 'appeal_status_computed',
      options: [
        { value: 'created', label: 'Created' },
        { value: 'approved', label: 'Approved' },
        { value: 'denied', label: 'Denied' }
      ]
    }
  ])

  it('maps the displayed label back to an exact filter on the status field', () => {
    expect(adapter.toAlternatives('Denied', ctx)).toEqual([
      [{ field: 'appeal_status_computed', operator: 'eq', value: 'denied' }]
    ])
  })

  it('matches case-insensitively and ignores surrounding whitespace', () => {
    expect(adapter.toAlternatives('  created ', ctx)).toEqual([
      [{ field: 'appeal_status_computed', operator: 'eq', value: 'created' }]
    ])
  })

  it('returns nothing for a term that is not a status label', () => {
    expect(adapter.toAlternatives('crea', ctx)).toEqual([])
    expect(adapter.toAlternatives('risk', ctx)).toEqual([])
  })

  it('emits one alternative per matching status field', () => {
    const multi = createStatusFieldsAdapter([
      { field: 'a_status', options: [{ value: 'open', label: 'Open' }] },
      { field: 'b_status', options: [{ value: 'open', label: 'Open' }] }
    ])
    expect(multi.toAlternatives('Open', ctx)).toEqual([
      [{ field: 'a_status', operator: 'eq', value: 'open' }],
      [{ field: 'b_status', operator: 'eq', value: 'open' }]
    ])
  })
})

describe('resolveSearchAlternatives', () => {
  const adapters: SearchAdapter[] = [
    createNumericFieldsAdapter(['payment.billed_amount']),
    createDaysUntilDueAdapter({ field: 'dates.end', formatUnit: formatDays })
  ]
  const ctx = { locale: 'en-US', now: DateTime.utc(2026, 6, 15) }

  it('routes a numeric term to the numeric adapter only', () => {
    expect(resolveSearchAlternatives(adapters, '75', ctx)).toEqual([
      [{ field: 'payment.billed_amount', operator: 'eq', value: '75' }]
    ])
  })

  it('routes a "X days" term to the days adapter only', () => {
    expect(resolveSearchAlternatives(adapters, '30 days', ctx)).toEqual([
      [
        { field: 'dates.end', operator: 'gte', value: '2026-07-15' },
        { field: 'dates.end', operator: 'lt', value: '2026-07-16' }
      ]
    ])
  })

  it('returns nothing for a plain text term', () => {
    expect(resolveSearchAlternatives(adapters, 'risk', ctx)).toEqual([])
  })
})
