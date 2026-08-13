import type { DashboardDomain } from '@/library-common-resources/validators/domains/Dashboard'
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
   * @param maxSeries - The maximum number of series to include (unused for this single series implementation)
   * @param otherLabel - The label for the "other" series (unused for this single series implementation)
   */
  public mapSingleSeriesChartData(
    maxSeries?: number,
    otherLabel?: string
  ): SingleSeriesChartValue[] {
    if (this.length === 0) return []

    const allKeys = this._chartData.data.map(item => item.key)
    const { keyToDate, getTick } = this._prepareDateFormatting(allKeys)

    return this._chartData.data.map(item => {
      const date = keyToDate[item.key]
      const seriesValue: SingleSeriesChartValue = {
        key: this.i18n.t('common.dates.standard', { date }),
        tick: getTick(date),
        // Preserve the raw ISO key so that Chart can distribute x-axis ticks
        // evenly across calendar time rather than by data-point index.
        dateKey: item.key,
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
