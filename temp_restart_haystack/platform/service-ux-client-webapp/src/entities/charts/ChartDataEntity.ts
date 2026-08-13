import type { DashboardDomain } from '@/library-common-resources/validators/domains/Dashboard'
import { dateStringToNativeDate } from '@/src/libs/helpers/dates'
import type { I18nHelpers } from '@/src/libs/i18n/i18nHelpers'
import { ChartDataBaseEntity } from './ChartDataBaseEntity'
import type { SingleSeriesChartValue } from './SingleSeriesChartValue'

/**
 * Encapsulates chart data and logic, providing convenient getters and helpers.
 */
export class ChartDataEntity extends ChartDataBaseEntity {
  private _chartData: DashboardDomain.ChartData

  constructor(data: DashboardDomain.ChartData, i18nHelpers: I18nHelpers) {
    super(i18nHelpers)
    this._chartData = data
  }

  /**
   * Get the number of data points in the chart
   */
  public get length(): number {
    return this._chartData.data.length
  }

  /**
   * Get labels for chart series
   * @param i18n - The i18n instance for localization
   * @param maxSeries - The maximum number of series to include (unused for this single series implementation)
   * @param otherLabel - The label for the "other" series (unused for this single series implementation)
   */
  public getLabels(maxSeries?: number, otherLabel?: string): string[] {
    return ['']
  }

  /**
   * Map chart data to single series format with formatted dates and values
   * @param i18n - The i18n instance for localization
   * @param maxSeries - The maximum number of series to include (unused for this single series implementation)
   * @param otherLabel - The label for the "other" series (unused for this single series implementation)
   */
  public mapSingleSeriesChartData(
    maxSeries?: number,
    otherLabel?: string
  ): SingleSeriesChartValue[] {
    if (this.length === 0) return []
    const keyToDate: Record<string, Date | string> = {}
    const years: number[] = []
    const months: number[] = []

    this._chartData.data.forEach(item => {
      try {
        const date = dateStringToNativeDate(item.key)
        keyToDate[item.key] = date
        years.push(date.getFullYear())
        months.push(date.getMonth())
      } catch (e) {
        keyToDate[item.key] = item.key
      }
    })
    const allSameYear = years.every(year => year === years[0])
    const allSameMonth = months.every(month => month === months[0])
    const getTick = (date: Date | string) => {
      if (typeof date === 'string') return date
      if (allSameYear && allSameMonth)
        return this.i18n.t('common.dates.dayOfMonth', { date })
      if (allSameYear)
        return this.i18n.t('common.dates.monthAndDayNumeric', { date })
      return this.i18n.t('common.dates.numericTwoDigitYear', { date })
    }

    return this._chartData.data.map(item => {
      const date = keyToDate[item.key]
      const seriesValue: SingleSeriesChartValue = {
        key: this.i18n.t('common.dates.standard', { date }),
        tick: getTick(date),
        value: item.value
      }
      return seriesValue
    })
  }

  /**
   * Static factory method to create a new ChartDataEntity instance
   * @param data The chart data to initialize the entity with
   * @returns A new instance of ChartDataEntity
   */
  public static createEntity(
    data: DashboardDomain.ChartData,
    i18nHelpers: I18nHelpers
  ) {
    return new ChartDataEntity(data, i18nHelpers)
  }
}
