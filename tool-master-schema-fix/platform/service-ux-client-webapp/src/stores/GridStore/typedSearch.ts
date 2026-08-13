import { DateTime } from 'luxon'
import type { BuildListParamsFilterAlternative } from '@/library-common-resources/validators/domains/Common/entities/listParams'

/**
 * A Luxon parse format paired with the calendar granularity it represents. The
 * granularity determines the matched range (e.g. `yyyy` → the whole year).
 */
export interface TypedSearchDateFormat {
  format: string
  unit: 'year' | 'month' | 'day'
}

/**
 * Context passed to search adapters when resolving a term.
 */
export interface SearchAdapterContext {
  /** Active locale (e.g. "en-US"), used for locale-aware number parsing. */
  locale: string
  /**
   * IANA timezone used to interpret date terms. Defaults to the system zone,
   * which matches how date cells are displayed, so a typed date matches the rows
   * that show it. Injectable for deterministic tests.
   */
  zone?: string
  /** Reference "now" for relative adapters; defaults to the current UTC day. */
  now?: DateTime
}

/**
 * Turns a global search term into field-specific filter alternatives. Each
 * returned alternative is a list of AND-ed expressions; multiple alternatives
 * (across adapters) are OR-ed with the text search by the query builder. Return
 * an empty array when the term doesn't match this adapter.
 *
 * This is the extension point for "search by the value you see": a column whose
 * displayed value is a transform of a real indexed field provides an adapter
 * that recognizes its display format and emits filters against the real field.
 */
export interface SearchAdapter {
  toAlternatives(
    term: string,
    ctx: SearchAdapterContext
  ): BuildListParamsFilterAlternative[]
}

/**
 * Per-grid configuration for typed/scoped global search. The numeric/date field
 * lists drive built-in adapters; `adapters` adds custom ones (e.g. a derived
 * "days until due" column that maps back onto a real date field).
 */
export interface TypedSearchConfig {
  /** Backend field names of numeric columns to match exactly when the term is a number. */
  numericFields?: string[]
  /** Backend field names of date columns to match by range when the term is a date. */
  dateFields?: string[]
  /**
   * Backend field names of date+time columns (rendered as a localized date +
   * time). A full date+time term matches the displayed minute; a bare date
   * matches the whole day. Use this instead of `dateFields` for columns that show
   * a time component.
   */
  dateTimeFields?: string[]
  /**
   * Date parse formats to attempt, in priority order. Defaults to the
   * `MM/dd/yyyy` family (matching the grid's default date display) plus ISO and
   * partial year/month forms.
   */
  dateFormats?: TypedSearchDateFormat[]
  /**
   * Status columns whose displayed (translated) label should map back to an exact
   * filter on the underlying status field. Lets a user type "Created" (as shown)
   * and have it scope the search to that status — see {@link StatusFieldConfig}.
   */
  statusFields?: StatusFieldConfig[]
  /** Custom adapters for derived/virtual columns. */
  adapters?: SearchAdapter[]
}

/** A status value as stored/queried in ES, paired with its displayed label. */
export interface StatusFieldOption {
  /** Machine value queried in ES (e.g. "created"). */
  value: string
  /** Localized label shown in the column and its filter (e.g. "Created"). */
  label: string
}

/**
 * A status column for typed search: the backend field its filter targets (often a
 * computed runtime field) and the machine-value/label pairs it can take. Reuse
 * the same `{ value, label }` options the column's dropdown filter is built from.
 */
export interface StatusFieldConfig {
  field: string
  options: StatusFieldOption[]
}

/**
 * Default date parse formats. Full dates are tried before partials so a complete
 * date isn't mistaken for a year/month. Mirrors the grid's `MM/dd/yyyy` display.
 */
export const DEFAULT_TYPED_SEARCH_DATE_FORMATS: TypedSearchDateFormat[] = [
  { format: 'MM/dd/yyyy', unit: 'day' },
  { format: 'M/d/yyyy', unit: 'day' },
  { format: 'yyyy-MM-dd', unit: 'day' },
  { format: 'MM/yyyy', unit: 'month' },
  { format: 'M/yyyy', unit: 'month' },
  { format: 'yyyy-MM', unit: 'month' },
  { format: 'yyyy', unit: 'year' }
]

const CURRENCY_SYMBOLS_REGEX = /[$€£¥]/g

/**
 * Parse a search term as a locale-aware number. Honors the locale's group and
 * decimal separators and tolerates a currency symbol, so "$75.00" and (de-DE)
 * "1.234,56" both parse correctly. Returns undefined when the term isn't purely
 * numeric (e.g. procedure codes like "G0396" or dates).
 */
export function parseLocaleNumber(
  raw: string,
  locale: string
): number | undefined {
  const text = raw.trim()
  if (!text) {
    return undefined
  }

  // Reject anything with letters — codes, month names, etc. are not amounts.
  if (/[a-z]/i.test(text)) {
    return undefined
  }

  const parts = new Intl.NumberFormat(locale).formatToParts(12345.6)
  const groupSeparator = parts.find(part => part.type === 'group')?.value ?? ','
  const decimalSeparator =
    parts.find(part => part.type === 'decimal')?.value ?? '.'

  let cleaned = text.replace(/\s/g, '').split(groupSeparator).join('')
  if (decimalSeparator !== '.') {
    cleaned = cleaned.split(decimalSeparator).join('.')
  }
  cleaned = cleaned.replace(CURRENCY_SYMBOLS_REGEX, '')

  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) {
    return undefined
  }

  const value = Number(cleaned)
  return Number.isFinite(value) ? value : undefined
}

/**
 * Parse a full or partial date search term into an inclusive-start /
 * exclusive-end instant range. The term is interpreted in `zone` (defaulting to
 * the system zone, which matches how date cells are displayed), and the
 * boundaries are returned as absolute UTC ISO instants so Elasticsearch matches
 * the same rows the user sees — avoiding the off-by-one when stored values carry
 * a UTC time component and the browser is behind UTC. Returns undefined when the
 * term isn't a recognizable date.
 */
export function parseSearchDateRange(
  raw: string,
  formats: TypedSearchDateFormat[] = DEFAULT_TYPED_SEARCH_DATE_FORMATS,
  zone?: string
): { gte: string; lt: string } | undefined {
  const text = raw.trim()
  if (!text) {
    return undefined
  }

  const parseOptions = zone ? { zone } : undefined

  for (const { format, unit } of formats) {
    const parsed = DateTime.fromFormat(text, format, parseOptions)
    if (parsed.isValid) {
      const start = parsed.startOf(unit)
      const end = start.plus({ [`${unit}s`]: 1 })
      const gte = start.toUTC().toISO()
      const lt = end.toUTC().toISO()
      if (gte && lt) {
        return { gte, lt }
      }
    }
  }

  return undefined
}

// Locale-aware datetime parse formats, tried in order. Luxon macro tokens adapt
// to the active locale, so `f` matches the short date+time a column renders via
// toLocaleString (e.g. en-US "5/11/2026, 2:25 PM"); `ff`/`F` cover medium and
// with-seconds variants. The match granularity is the minute — the finest unit
// the column shows.
const DATETIME_MACRO_FORMATS = ['f', 'ff', 'F'] as const

/**
 * Parse a full date+time search term (as displayed, e.g. "5/11/2026, 2:25 PM")
 * into the inclusive-start / exclusive-end instant range covering that minute.
 * The term is interpreted in `zone` (defaulting to the system zone, matching how
 * the cell is displayed) and `locale` (so the format follows the user's locale).
 * Returns undefined when the term isn't a recognizable date+time.
 */
export function parseSearchDateTimeRange(
  raw: string,
  locale: string,
  zone?: string
): { gte: string; lt: string } | undefined {
  const text = raw.trim()
  if (!text) {
    return undefined
  }

  const parseOptions = zone ? { locale, zone } : { locale }

  for (const format of DATETIME_MACRO_FORMATS) {
    const parsed = DateTime.fromFormat(text, format, parseOptions)
    if (parsed.isValid) {
      const start = parsed.startOf('minute')
      const end = start.plus({ minutes: 1 })
      const gte = start.toUTC().toISO()
      const lt = end.toUTC().toISO()
      if (gte && lt) {
        return { gte, lt }
      }
    }
  }

  return undefined
}

/** Normalize unicode spaces and case so rendered units and typed terms compare cleanly. */
function normalizeUnitText(value: string): string {
  // JS \s already covers NBSP and narrow NBSP, so a single class suffices.
  return value.replace(/\s+/g, ' ').trim().toLowerCase()
}

interface UnitAffix {
  prefix: string
  suffix: string
}

/**
 * Discover the literal text around the number in a unit format by rendering it
 * at representative counts and diffing out the (separately formatted) number.
 * This inverts the i18n formatter so we recognize "X days"/"1 day" in any locale
 * without hardcoding the unit word or plural rules.
 */
function extractUnitAffixes(
  formatUnit: (count: number) => string,
  locale: string
): UnitAffix[] {
  // Small magnitudes only, so compact notation matches plain formatting; covers
  // singular/plural/zero/negative categories across locales.
  const sampleCounts = [0, 1, 2, 3, 5, 11, 21, 100, -1, -2]
  const affixes = new Map<string, UnitAffix>()

  for (const count of sampleCounts) {
    const rendered = normalizeUnitText(formatUnit(count))
    const numberText = normalizeUnitText(
      new Intl.NumberFormat(locale).format(count)
    )
    const index = rendered.indexOf(numberText)
    if (index === -1) {
      continue
    }

    const prefix = rendered.slice(0, index)
    const suffix = rendered.slice(index + numberText.length)
    // Require a unit affix so we don't match a bare number (handled elsewhere).
    if (!prefix && !suffix) {
      continue
    }
    affixes.set(`${prefix} ${suffix}`, { prefix, suffix })
  }

  return [...affixes.values()]
}

/**
 * Parse a unit-formatted term (e.g. "30 days", "1 day", "-506 days") into its
 * integer count, by stripping the locale-derived affixes. Returns undefined when
 * the term doesn't match the unit format or isn't a whole number.
 */
export function parseUnitCount(
  term: string,
  formatUnit: (count: number) => string,
  locale: string
): number | undefined {
  const text = normalizeUnitText(term)
  if (!text) {
    return undefined
  }

  for (const { prefix, suffix } of extractUnitAffixes(formatUnit, locale)) {
    if (
      text.length < prefix.length + suffix.length ||
      !text.startsWith(prefix) ||
      !text.endsWith(suffix)
    ) {
      continue
    }

    const middle = text.slice(prefix.length, text.length - suffix.length)
    const value = parseLocaleNumber(middle, locale)
    if (value !== undefined && Number.isInteger(value)) {
      return value
    }
  }

  return undefined
}

/**
 * Built-in adapter: matches a numeric term exactly against the given columns.
 */
export function createNumericFieldsAdapter(fields: string[]): SearchAdapter {
  return {
    toAlternatives(term, ctx) {
      if (!fields.length) {
        return []
      }
      const value = parseLocaleNumber(term, ctx.locale)
      if (value === undefined) {
        return []
      }
      return fields.map(field => [
        { field, operator: 'eq', value: String(value) }
      ])
    }
  }
}

/**
 * Built-in adapter: matches a (partial) date term as a range against the columns.
 */
export function createDateFieldsAdapter(
  fields: string[],
  formats?: TypedSearchDateFormat[]
): SearchAdapter {
  return {
    toAlternatives(term, ctx) {
      if (!fields.length) {
        return []
      }
      const range = parseSearchDateRange(term, formats, ctx.zone)
      if (!range) {
        return []
      }
      return fields.map(field => [
        { field, operator: 'gte', value: range.gte },
        { field, operator: 'lt', value: range.lt }
      ])
    }
  }
}

/**
 * Built-in adapter for date+time columns (rendered as a localized date + time,
 * e.g. "5/11/2026, 2:25 PM"). A full date+time term matches the displayed minute
 * exactly; a date-only term matches the whole day. Both are interpreted in the
 * user's locale and zone, so search matches the value the user sees. (Bare-time
 * search isn't supported — it would require timezone-aware time-of-day matching
 * server-side.)
 */
export function createDateTimeFieldsAdapter(
  fields: string[],
  formats?: TypedSearchDateFormat[]
): SearchAdapter {
  return {
    toAlternatives(term, ctx) {
      if (!fields.length) {
        return []
      }

      // Try the most specific match first: a full date+time → that minute.
      const minute = parseSearchDateTimeRange(term, ctx.locale, ctx.zone)
      if (minute) {
        return fields.map(field => [
          { field, operator: 'gte', value: minute.gte },
          { field, operator: 'lt', value: minute.lt }
        ])
      }

      // Otherwise a bare date → the whole day.
      const day = parseSearchDateRange(term, formats, ctx.zone)
      if (day) {
        return fields.map(field => [
          { field, operator: 'gte', value: day.gte },
          { field, operator: 'lt', value: day.lt }
        ])
      }

      return []
    }
  }
}

export interface DaysUntilDueAdapterConfig {
  /** Real backend date field the displayed "days" value is derived from. */
  field: string
  /** The grid's own unit formatter, e.g. `count => t('common.unitsFull.days', { count })`. */
  formatUnit: (count: number) => string
}

/**
 * Adapter for a derived "days until due" column (displayed as "X days"). The
 * value is `floor(date − today)` in UTC days, so "X days" maps to the single UTC
 * day `today + X` on the underlying date field (exact-day match).
 */
export function createDaysUntilDueAdapter(
  config: DaysUntilDueAdapterConfig
): SearchAdapter {
  return {
    toAlternatives(term, ctx) {
      const days = parseUnitCount(term, config.formatUnit, ctx.locale)
      if (days === undefined) {
        return []
      }
      const today = (ctx.now ?? DateTime.utc()).startOf('day')
      const start = today.plus({ days })
      const end = start.plus({ days: 1 })
      return [
        [
          {
            field: config.field,
            operator: 'gte',
            value: start.toFormat('yyyy-MM-dd')
          },
          {
            field: config.field,
            operator: 'lt',
            value: end.toFormat('yyyy-MM-dd')
          }
        ]
      ]
    }
  }
}

export interface DaysSinceAdapterConfig {
  /** Real backend date field the displayed "days since" value is derived from. */
  field: string
  /** The grid's own unit formatter, e.g. `count => t('common.unitsFull.days', { count })`. */
  formatUnit: (count: number) => string
}

/**
 * Adapter for a derived "days since" column such as Aging (displayed as "X
 * days"). The mirror of {@link createDaysUntilDueAdapter}: the value is
 * `floor(today − date)` in UTC days, so "X days" maps to the single UTC day
 * `today − X` on the underlying date field (exact-day match).
 */
export function createDaysSinceAdapter(
  config: DaysSinceAdapterConfig
): SearchAdapter {
  return {
    toAlternatives(term, ctx) {
      const days = parseUnitCount(term, config.formatUnit, ctx.locale)
      if (days === undefined) {
        return []
      }
      const today = (ctx.now ?? DateTime.utc()).startOf('day')
      const start = today.minus({ days })
      const end = start.plus({ days: 1 })
      return [
        [
          {
            field: config.field,
            operator: 'gte',
            value: start.toFormat('yyyy-MM-dd')
          },
          {
            field: config.field,
            operator: 'lt',
            value: end.toFormat('yyyy-MM-dd')
          }
        ]
      ]
    }
  }
}

/**
 * Built-in adapter: matches a term against the displayed labels of one or more
 * status columns and emits an exact (`eq`) filter on the underlying status field.
 * Matching is a case-insensitive, locale-aware comparison of the full label, so
 * typing the status exactly as shown ("Created", "Denied", …) scopes the search
 * to it. When the status field is a computed runtime field that defaults absent
 * values to a base status, filtering by that base status also returns rows with
 * no value yet — exactly what the column displays.
 */
export function createStatusFieldsAdapter(
  statusFields: StatusFieldConfig[]
): SearchAdapter {
  return {
    toAlternatives(term, ctx) {
      if (!statusFields.length) {
        return []
      }
      const text = term.trim().toLocaleLowerCase(ctx.locale)
      if (!text) {
        return []
      }

      const alternatives: BuildListParamsFilterAlternative[] = []
      for (const { field, options } of statusFields) {
        for (const { value, label } of options) {
          if (label.trim().toLocaleLowerCase(ctx.locale) === text) {
            alternatives.push([{ field, operator: 'eq', value }])
          }
        }
      }
      return alternatives
    }
  }
}

/**
 * Build the adapter list for a grid from its typed-search config: built-in
 * numeric/date/status adapters plus any custom adapters.
 */
export function createSearchAdapters(
  config: TypedSearchConfig
): SearchAdapter[] {
  const adapters: SearchAdapter[] = []

  if (config.numericFields?.length) {
    adapters.push(createNumericFieldsAdapter(config.numericFields))
  }
  if (config.dateFields?.length) {
    adapters.push(
      createDateFieldsAdapter(config.dateFields, config.dateFormats)
    )
  }
  if (config.dateTimeFields?.length) {
    adapters.push(
      createDateTimeFieldsAdapter(config.dateTimeFields, config.dateFormats)
    )
  }
  if (config.statusFields?.length) {
    adapters.push(createStatusFieldsAdapter(config.statusFields))
  }
  if (config.adapters?.length) {
    adapters.push(...config.adapters)
  }

  return adapters
}

/**
 * Resolve all field-specific search alternatives for a term across the adapters.
 * Returns an empty array when the term is blank or no adapter matches, in which
 * case the caller falls back to a plain text search.
 */
export function resolveSearchAlternatives(
  adapters: SearchAdapter[],
  term: string,
  ctx: SearchAdapterContext
): BuildListParamsFilterAlternative[] {
  const text = term.trim()
  if (!text) {
    return []
  }

  return adapters.flatMap(adapter => adapter.toAlternatives(text, ctx))
}
