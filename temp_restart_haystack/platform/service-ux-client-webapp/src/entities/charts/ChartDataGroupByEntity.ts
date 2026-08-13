import type { DashboardDomain } from '@/library-common-resources/validators/domains/Dashboard'
import { dateStringToNativeDate } from '@/src/libs/helpers/dates'
import type { I18nHelpers } from '@/src/libs/i18n/i18nHelpers'
import type { UnitNamespace } from '@/src/stores/DashboardStore'
import {
  ChartDataBaseEntity,
  DEFAULT_MAX_SERIES,
  DEFAULT_OTHER_LABEL
} from './ChartDataBaseEntity'
import type { MultiSeriesChartValue } from './MultiSeriesChartValue'
import type { SingleSeriesChartValue } from './SingleSeriesChartValue'

export interface FormattedDataSet extends DashboardDomain.DataSet {
  keyFormatted: string
  valueFormatted: string
}

export interface FormattedLabeledSeries
  extends Omit<DashboardDomain.LabeledSeries, 'data'> {
  key: string
  labelFormatted: string
  valueFormatted: string
  data: FormattedDataSet[]
}

/**
 * Encapsulates grouped chart data and logic, providing convenient getters and helpers.
 * This entity handles multiple series data where each series has its own label and data points.
 */
export class ChartDataGroupByEntity extends ChartDataBaseEntity {
  private _chartData: DashboardDomain.ChartDataGroupBy

  constructor(
    data: DashboardDomain.ChartDataGroupBy,
    i18nHelpers: I18nHelpers
  ) {
    super(i18nHelpers)
    this._chartData = data
  }

  /**
   * Get the number of data points in the chart
   */
  public get length(): number {
    return this._chartData.data[0]?.data.length || 0
  }

  /**
   * Get processed chart data with optional series grouping applied
   *
   * This method performs the actual aggregation logic:
   * - Sorts series by total value (descending) to identify top performers
   * - Keeps top N series based on maxSeries limit
   * - Combines remaining smaller series into an "Other" category by summing their values
   * - Creates aggregated data points and currentValue totals for the "Other" group
   *
   * @param maxSeries - The maximum number of series to include
   * @param otherLabel - The label for the "other" series
   * @returns The processed chart data with aggregation applied
   */
  private _getProcessedChartData(
    maxSeries?: number | null,
    otherLabel: string = DEFAULT_OTHER_LABEL
  ): DashboardDomain.ChartDataGroupBy {
    // Handle undefined -> default, null -> no limit, number -> use value
    const effectiveMaxSeries: number | null =
      maxSeries === undefined ? DEFAULT_MAX_SERIES : maxSeries

    if (
      effectiveMaxSeries === null ||
      (typeof effectiveMaxSeries === 'number' &&
        this._chartData.data.length <= effectiveMaxSeries)
    ) {
      return this._chartData
    }

    // At this point, effectiveMaxSeries is definitely a number
    const maxSeriesNumber = effectiveMaxSeries as number

    // Calculate total value for each series to determine top performers
    const seriesWithTotals = this._chartData.data.map(series => {
      const totalValue = series.data.reduce(
        (sum, dataPoint) => sum + dataPoint.value,
        0
      )
      return { series, totalValue }
    })

    // Sort by total value descending and take top N
    const sortedSeries = seriesWithTotals.sort(
      (a, b) => b.totalValue - a.totalValue
    )
    const topSeries = sortedSeries.slice(0, maxSeriesNumber)
    const otherSeries = sortedSeries.slice(maxSeriesNumber)

    // If no series to group, return original data
    if (otherSeries.length === 0) {
      return this._chartData
    }

    // Collect all unique keys from other series
    const otherKeys = new Set<string>()
    otherSeries.forEach(({ series }) => {
      series.data.forEach(dataPoint => otherKeys.add(dataPoint.key))
    })

    // Aggregate other series data by key
    const otherData = Array.from(otherKeys).map(key => {
      const totalValue = otherSeries.reduce((sum, { series }) => {
        const dataPoint = series.data.find(dp => dp.key === key)
        return sum + (dataPoint ? dataPoint.value : 0)
      }, 0)
      return { key, value: totalValue }
    })

    // Calculate total current value for the "other" series
    const otherCurrentValue = otherSeries.reduce(
      (sum, { series }) => sum + series.currentValue.value,
      0
    )

    // Create the "other" series
    const otherSeriesData = {
      label: otherLabel,
      currentValue: {
        unit: otherSeries[0]?.series.currentValue.unit || ('count' as const),
        value: otherCurrentValue
      },
      data: otherData
    }

    return {
      data: [...topSeries.map(({ series }) => series), otherSeriesData]
    }
  }

  /**
   * Get labels for chart series with optional series grouping applied
   * @param i18n - The i18n instance for localization
   * @param maxSeries - The maximum number of series to include
   * @param otherLabel - The label for the "other" series
   * @returns The labels for the chart series
   */
  public getLabels(
    maxSeries?: number | null,
    otherLabel: string = 'Other'
  ): string[] {
    const processedData = this._getProcessedChartData(maxSeries, otherLabel)
    return processedData.data.map(series =>
      this._getLabelFormatted(series.label)
    )
  }

  /**
   * Get breakdown data for the chartData for displaying series information (useful for print mode)
   *
   * This method returns aggregated totals for each series where:
   * - Each series.currentValue.value represents the sum total for that group/series
   * - When maxSeries limit is exceeded, smaller series are automatically combined into an "Other" category
   * - The "Other" category's value is the sum of all excluded series' currentValue.value totals
   * - No additional summing occurs here - values are already aggregated totals from _getProcessedData()
   *
   * @param i18n - The i18n instance for localization
   * @param maxSeries - The maximum number of series to include
   * @param otherLabel - The label for the "other" series
   * @returns Array of series breakdown data with labels and aggregated values
   */
  public getFormattedBreakdownData(
    maxSeries?: number | null,
    unitNamespace: UnitNamespace = 'common.unitsFull',
    otherLabel: string = 'Other'
  ): FormattedLabeledSeries[] {
    const processedData = this._getProcessedChartData(maxSeries, otherLabel)
    const getBreakdownGroupKey = (label: string, index: number) =>
      `breakdown-group-${index}-${label.toLowerCase().replace(/\s+/g, '-')}`
    return processedData.data.map((series, index) => ({
      ...series,
      key: getBreakdownGroupKey(series.label, index),
      labelFormatted: this._getLabelFormatted(series.label),
      valueFormatted: this._getValueFormatted(
        series.currentValue,
        unitNamespace
      ),
      data: series.data.map(dataPoint => ({
        ...dataPoint,
        keyFormatted: this._getLabelFormatted(dataPoint.key),
        valueFormatted: this._getValueFormatted(
          {
            unit: series.currentValue.unit,
            value: dataPoint.value
          },
          unitNamespace
        )
      }))
    }))
  }

  /**
   * Indicates whether this entity supports multiple series data
   * @returns True if multi-series data is supported, false otherwise
   */
  get supportsMultiSeries(): boolean {
    return true
  }

  /**
   * Single series implementation - converts multi-series to single by summing values
   * @param i18n - The i18n instance for localization
   * @param maxSeries - The maximum number of series to include
   * @param otherLabel - The label for the "other" series
   * @returns Formatted data suitable for single-series charts
   */
  public mapSingleSeriesChartData(
    maxSeries?: number | null,
    otherLabel: string = 'Other'
  ): SingleSeriesChartValue[] {
    const multiSeriesData = this.mapMultiSeriesChartData(maxSeries, otherLabel)

    return multiSeriesData.map(item => ({
      key: item.key,
      tick: item.tick,
      value: Object.values(item.series).reduce((sum, value) => sum + value, 0)
    }))
  }

  /**
   * Override the default multi-series implementation to provide true multi-series data
   * @param maxSeries - The maximum number of series to include
   * @param otherLabel - The label for the "other" series
   * @returns Formatted data suitable for multi-series charts
   */
  public mapMultiSeriesChartData(
    maxSeries?: number | null,
    otherLabel: string = 'Other'
  ): MultiSeriesChartValue[] {
    const processedData = this._getProcessedChartData(maxSeries, otherLabel)
    if (processedData.data.length === 0) return []

    // Collect all unique date keys across all series
    const allKeys = new Set<string>()
    processedData.data.forEach(series => {
      series.data.forEach(item => allKeys.add(item.key))
    })

    const sortedKeys = Array.from(allKeys).sort()
    const { keyToDate, getTick } = this._prepareDateFormatting(sortedKeys)

    return sortedKeys.map(key => {
      const date = keyToDate[key]
      const series: Record<string, number> = {}

      // Get the value for each series at this date point
      processedData.data.forEach(seriesData => {
        const seriesLabel = this._getLabelFormatted(seriesData.label)
        const dataPoint = seriesData.data.find(item => item.key === key)
        series[seriesLabel] = dataPoint ? dataPoint.value : 0
      })

      return {
        key: this.i18n.t('common.dates.standard', { date }),
        tick: getTick(date),
        series
      }
    })
  }

  /**
   * Prepare date formatting utilities for chart data
   * @param allKeys - The list of all date keys
   * @returns An object containing date formatting utilities
   */
  private _prepareDateFormatting(allKeys: string[]) {
    const keyToDate: Record<string, Date | string> = {}
    const years: number[] = []
    const months: number[] = []

    allKeys.forEach(key => {
      try {
        const date = dateStringToNativeDate(key)
        keyToDate[key] = date
        years.push(date.getFullYear())
        months.push(date.getMonth())
      } catch (e) {
        keyToDate[key] = key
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

    return { keyToDate, getTick }
  }

  /**
   * Map data for multi-series area chart display
   * @param i18n - The i18n instance for localization
   * @param maxSeries - The maximum number of series to include
   * @param otherLabel - The label for the "other" series
   * @returns Formatted data suitable for multi-series area charts
   */
  mapMultiSeriesAreaChartData(
    maxSeries?: number | null,
    otherLabel: string = 'Other'
  ): MultiSeriesChartValue[] {
    const processedData = this._getProcessedChartData(maxSeries, otherLabel)
    if (processedData.data.length === 0) return []

    // Collect all unique date keys across all series
    const allKeys = new Set<string>()
    processedData.data.forEach(series => {
      series.data.forEach(item => allKeys.add(item.key))
    })

    const sortedKeys = Array.from(allKeys).sort()
    const { keyToDate, getTick } = this._prepareDateFormatting(sortedKeys)

    return sortedKeys.map(key => {
      const date = keyToDate[key]
      const series: Record<string, number> = {}

      // Get the value for each series at this date point
      processedData.data.forEach(seriesData => {
        const seriesLabel = this._getLabelFormatted(seriesData.label)
        const dataPoint = seriesData.data.find(item => item.key === key)
        series[seriesLabel] = dataPoint ? dataPoint.value : 0
      })

      return {
        key: this.i18n.t('common.dates.standard', { date }),
        tick: getTick(date),
        series
      }
    })
  }

  /**
   * Static
   */

  /**
   * Create a new instance of ChartDataGroupByEntity
   * @param data The chart data to initialize the entity with
   * @returns A new instance of ChartDataGroupByEntity
   */
  public static createEntity(
    data: DashboardDomain.ChartDataGroupBy,
    i18nHelpers: I18nHelpers
  ) {
    return new ChartDataGroupByEntity(data, i18nHelpers)
  }
}
