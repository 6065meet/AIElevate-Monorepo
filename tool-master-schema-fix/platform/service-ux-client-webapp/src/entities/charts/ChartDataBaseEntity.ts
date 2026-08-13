import type { DashboardDomain } from '@/library-common-resources/validators/domains/Dashboard'
import { dateStringToNativeDate } from '@/src/libs/helpers/dates'
import type { I18nHelpers } from '@/src/libs/i18n/i18nHelpers'
import { getDebugLogger } from '@/src/libs/logger'
import type { UnitNamespace } from '@/src/stores/DashboardStore'
import type { MultiSeriesChartValue } from './MultiSeriesChartValue'
import type { SingleSeriesChartValue } from './SingleSeriesChartValue'

const DEFAULT_T_NS = 'common.labels'
export const DEFAULT_MAX_SERIES: number | null = 10
export const DEFAULT_OTHER_LABEL = 'Other'
/**
 * Abstract base class for chart data entities providing common functionality and interface
 */
export abstract class ChartDataBaseEntity {
  constructor(i18nHelpers: I18nHelpers) {
    this.i18n = i18nHelpers
  }
  protected readonly i18n: I18nHelpers

  /**
   * Get localized label for chart data
   * @param label - The label key to translate
   * @param ns - Optional namespace for translation lookup
   * @returns The translated label or original label if no translation exists
   */
  protected _getLabelFormatted(label: string, ns?: string): string {
    // Check custom namespace first if provided
    if (ns && label && this.i18n.exists(`${ns}.${label}`)) {
      return this.i18n.tUnsafe(`${ns}.${label}`)
    }

    // Check default namespace
    const defaultKey = `${DEFAULT_T_NS}.${label}`
    if (this.i18n.exists(defaultKey)) {
      return this.i18n.tUnsafe(defaultKey)
    }

    // If no translation exists, return the original label
    return label
  }
  /**
   * Get localized label for chart data
   * @param value - The value to translate
   * @returns The translated label or original label if no translation exists
   */
  protected _getValueFormatted(
    value: DashboardDomain.Value,
    unitNamespace: UnitNamespace = 'common.unitsFull'
  ): string {
    // use common.units namespace
    return this.i18n.t(`${unitNamespace}.${value.unit}`, {
      count: value.value
    })
  }

  /**
   * Abstract method to map chart data to single series format
   * @param maxSeries - Optional maximum number of series to include
   * @param otherLabel - Optional label for grouped series
   * @returns Array of single series chart values
   */
  abstract mapSingleSeriesChartData(
    maxSeries?: number | null,
    otherLabel?: string
  ): SingleSeriesChartValue[]

  /**
   * Abstract method to get labels for chart series
   * @param maxSeries - Optional maximum number of series to include
   * @param otherLabel - Optional label for grouped series
   * @returns Array of translated series labels
   */
  abstract getLabels(maxSeries?: number | null, otherLabel?: string): string[]

  abstract get length(): number

  /**
   * Multi-series support - default implementation converts single series to multi-series
   * @param maxSeries - Optional maximum number of series to include
   * @param otherLabel - Label for grouped series (default: 'Other')
   * @returns Array of multi-series chart values
   */
  mapMultiSeriesChartData(
    maxSeries?: number | null,
    otherLabel: string = DEFAULT_OTHER_LABEL
  ): MultiSeriesChartValue[] {
    const singleSeriesData = this.mapSingleSeriesChartData(
      maxSeries,
      otherLabel
    )
    const labels = this.getLabels(maxSeries, otherLabel)

    return singleSeriesData.map(item => ({
      key: item.key,
      tick: item.tick,
      // Forward the raw ISO date key so Chart can distribute ticks by calendar time.
      dateKey: item.dateKey,
      series: {
        [labels[0] || 'value']: item.value
      }
    }))
  }

  /**
   * Prepare date formatting utilities for chart x-axis tick labels.
   * Determines the appropriate date format based on whether all dates share the same year/month
   * and the overall date span:
   * - Same year + same month: show day only (e.g. "01")
   * - Same year: show month/day (e.g. "01/05")
   * - Different years, narrow span (< 60 days, e.g. Dec–Jan): show month/day/year (e.g. "01/05/26")
   * - Different years, wide span (≥ 60 days): show compact month+year (e.g. "Jan 25") to
   *   prevent label overlap on small chart cards where day-level precision adds no value
   * @param allKeys - The list of date string keys (e.g. "2025-01-05")
   * @returns keyToDate map and a getTick formatter function
   */
  protected _prepareDateFormatting(allKeys: string[]): {
    keyToDate: Record<string, Date | string>
    getTick: (date: Date | string) => string
  } {
    const keyToDate: Record<string, Date | string> = {}
    const years: number[] = []
    const months: number[] = []
    const parsedDates: Date[] = []

    allKeys.forEach(key => {
      try {
        const date = dateStringToNativeDate(key)
        keyToDate[key] = date
        years.push(date.getFullYear())
        months.push(date.getMonth())
        parsedDates.push(date)
      } catch (e) {
        // Fall back to the raw string as the tick label when parsing fails.
        // This keeps the chart renderable even with unexpected key formats.
        getDebugLogger().warn('ChartDataBaseEntity: failed to parse date key', {
          key,
          error: e
        })
        keyToDate[key] = key
      }
    })

    const allSameYear =
      years.length > 0 && years.every(year => year === years[0])
    const allSameMonth =
      months.length > 0 && months.every(month => month === months[0])

    const MS_PER_DAY = 86_400_000
    const WIDE_SPAN_DAYS = 60
    const spanDays =
      parsedDates.length >= 2
        ? (parsedDates[parsedDates.length - 1].getTime() -
            parsedDates[0].getTime()) /
          MS_PER_DAY
        : 0
    const isWideMultiYearSpan = !allSameYear && spanDays >= WIDE_SPAN_DAYS

    const getTick = (date: Date | string): string => {
      if (typeof date === 'string') return date
      if (allSameYear && allSameMonth)
        return this.i18n.t('common.dates.dayOfMonth', { date })
      if (allSameYear)
        return this.i18n.t('common.dates.monthAndDayNumeric', { date })
      if (isWideMultiYearSpan)
        return this.i18n.t('common.dates.monthShortAndTwoDigitYear', { date })
      return this.i18n.t('common.dates.numericTwoDigitYear', { date })
    }

    return { keyToDate, getTick }
  }

  /**
   * Check if this entity supports true multi-series data
   * @returns Boolean indicating multi-series support capability
   */
  get supportsMultiSeries(): boolean {
    return false
  }
}
