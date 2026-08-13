import type { DashboardDomain } from '@/library-common-resources/validators/domains/Dashboard'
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

    // At this point, the early return has narrowed effectiveMaxSeries to number
    const maxSeriesNumber = effectiveMaxSeries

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

    // Pre-index each "other" series by key for O(1) lookups during aggregation
    const otherSeriesIndexed = otherSeries.map(({ series }) => ({
      series,
      byKey: new Map(series.data.map(dp => [dp.key, dp.value]))
    }))

    // Aggregate other series data by key
    const otherData = Array.from(otherKeys).map(key => {
      const totalValue = otherSeriesIndexed.reduce((sum, { byKey }) => {
        return sum + (byKey.get(key) ?? 0)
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
   */
  public getLabels(
    maxSeries?: number | null,
    otherLabel: string = DEFAULT_OTHER_LABEL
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
   */
  public getFormattedBreakdownData(
    maxSeries?: number | null,
    unitNamespace: UnitNamespace = 'common.unitsFull',
    otherLabel: string = DEFAULT_OTHER_LABEL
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
   */
  get supportsMultiSeries(): boolean {
    return true
  }

  /**
   * Single series implementation - converts multi-series to single by summing values
   */
  public mapSingleSeriesChartData(
    maxSeries?: number | null,
    otherLabel: string = DEFAULT_OTHER_LABEL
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
   */
  public mapMultiSeriesChartData(
    maxSeries?: number | null,
    otherLabel: string = DEFAULT_OTHER_LABEL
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

    // Pre-index each series by key for O(1) lookups per date point
    const seriesIndexed = processedData.data.map(seriesData => ({
      label: this._getLabelFormatted(seriesData.label),
      byKey: new Map(seriesData.data.map(item => [item.key, item.value]))
    }))

    return sortedKeys.map(key => {
      const date = keyToDate[key]
      const series: Record<string, number> = {}

      // Get the value for each series at this date point
      seriesIndexed.forEach(({ label, byKey }) => {
        series[label] = byKey.get(key) ?? 0
      })

      return {
        key: this.i18n.t('common.dates.standard', { date }),
        tick: getTick(date),
        // Preserve the raw ISO key so that Chart can distribute x-axis ticks
        // evenly across calendar time rather than by data-point index.
        dateKey: key,
        series
      }
    })
  }

  /**
   * Static
   */

  /**
   * Create a new instance of ChartDataGroupByEntity
   */
  public static createEntity(
    data: DashboardDomain.ChartDataGroupBy,
    i18nHelpers: I18nHelpers
  ) {
    return new ChartDataGroupByEntity(data, i18nHelpers)
  }
}
