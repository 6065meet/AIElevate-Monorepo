import type { DashboardDomain } from '@/library-common-resources/validators/domains/Dashboard'
import type { UnitNamespace } from '@/src/stores/DashboardStore'
import type { RootStore } from '@/src/stores/RootStore'
import type { MultiSeriesChartValue } from './MultiSeriesChartValue'
import type { SingleSeriesChartValue } from './SingleSeriesChartValue'

const DEFAULT_T_NS = 'common.labels'
export const DEFAULT_MAX_SERIES: number | null = 10
export const DEFAULT_OTHER_LABEL = 'Other'
/**
 * Abstract base class for chart data entities providing common functionality and interface
 */
export abstract class ChartDataBaseEntity {
  constructor(rootStore: RootStore) {
    this._rootStore = rootStore
  }
  protected _rootStore: RootStore

  /**
   * i18n translation helpers from root store
   */
  protected get t() {
    return this._rootStore.i18nHelpers.t
  }

  /**
   * Unsafe translation function (no type safety)
   */
  protected get tUnsafe() {
    return this._rootStore.i18nHelpers.tUnsafe
  }

  /**
   * Pluralization helper function
   */
  protected get tPlural() {
    return this._rootStore.i18nHelpers.tPlural
  }

  /**
   * Check if translation key exists
   */
  protected get tExists() {
    return this._rootStore.i18nHelpers.exists
  }

  /**
   * Get localized label for chart data
   * @param label - The label key to translate
   * @param ns - Optional namespace for translation lookup
   * @returns The translated label or original label if no translation exists
   */
  protected _getLabelFormatted(label: string, ns?: string): string {
    // Check custom namespace first if provided
    if (ns && label && this.tExists(`${ns}.${label}`)) {
      return this.tUnsafe(`${ns}.${label}`)
    }

    // Check default namespace
    const defaultKey = `${DEFAULT_T_NS}.${label}`
    if (this.tExists(defaultKey)) {
      return this.tUnsafe(defaultKey)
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
    return this.t(`${unitNamespace}.${value.unit}`, {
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
      series: {
        [labels[0] || 'value']: item.value
      }
    }))
  }

  /**
   * Check if this entity supports true multi-series data
   * @returns Boolean indicating multi-series support capability
   */
  get supportsMultiSeries(): boolean {
    return false
  }
}
