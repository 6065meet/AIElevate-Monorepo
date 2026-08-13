import { action, computed, makeObservable, observable } from 'mobx'
import type { DashboardDomain } from '@/library-common-resources/validators/domains/Dashboard'
import type { ChartDataPoint } from '@/src/components/ui/Charts/interfaces'
import type { RootStore } from '@/src/stores/RootStore'
import { DashboardBaseWidgetStore } from './DashboardBaseWidgetStore'

/**
 * Options interface for BarChartWidgetStore
 */
interface BarChartWidgetStoreOptions {
  id: 'welcome' | DashboardDomain.Kpi | 'denial_codes'
}

/**
 * Store for managing bar chart widget data showing top denial codes
 */
export class BarChartWidgetStore extends DashboardBaseWidgetStore<
  DashboardDomain.DenialCodeRequest,
  DashboardDomain.DenialCodeResponse,
  BarChartWidgetStoreOptions
> {
  @observable private _topN = 5

  /**
   * Constructs a new BarChartWidgetStore instance
   */
  constructor(rootStore: RootStore, options: BarChartWidgetStoreOptions) {
    super(rootStore, options)
    makeObservable(this)
  }

  /**
   * Sets the number of top denial codes to fetch
   */
  @action
  setTopN(topN: number): void {
    this._topN = topN
  }

  /**
   * Public Methods
   */

  /**
   * Gets the widget title from translations
   */
  getTitle(): string {
    return this.t(`${this.translationNS}.title`)
  }

  /**
   * Gets the print-specific title for the TOC
   */
  getPrintTitle(): string {
    const key = `${this.translationNS}.printTitle`
    if (this.tExists(key)) {
      const actualCount = this.chartData?.length ?? 0
      // If there's no data, use a generic title without the count
      if (actualCount === 0) {
        return this.t('routes.dashboard.widget.denial_codes.printTitleNoData')
      }
      return this.tUnsafe(key, { count: actualCount })
    }
    return this.getTitle()
  }

  /**
   * Computed Properties
   */

  /**
   * Gets the chart data formatted for the BarChart component
   */
  @computed
  get chartData(): ChartDataPoint[] {
    if (!this.$entity?.chartData?.data) {
      return []
    }

    // The response is ChartData which has data: DataSet[]
    // DataSet is { key: string, value: number, count?: number }
    const datasets = this.$entity.chartData.data

    // Check if it's the simple ChartData format (not grouped)
    if (Array.isArray(datasets) && datasets.length > 0) {
      // Type guard to check if it's a DataSet array
      const firstItem = datasets[0]
      if (
        firstItem !== undefined &&
        'key' in firstItem &&
        'value' in firstItem
      ) {
        return (datasets as DashboardDomain.DataSet[]).map(item => ({
          key: item.key,
          tick: item.key,
          value: item.value
        }))
      }
    }

    return []
  }

  /**
   * Gets count data for tooltips showing number of claims per denial code
   */
  @computed
  get countData(): Record<string, number> {
    if (!this.$entity?.chartData?.data) {
      return {}
    }

    const datasets = this.$entity.chartData.data
    const counts: Record<string, number> = {}

    if (Array.isArray(datasets) && datasets.length > 0) {
      const firstItem = datasets[0]
      if (
        firstItem !== undefined &&
        'key' in firstItem &&
        'value' in firstItem
      ) {
        ;(datasets as DashboardDomain.DataSet[]).forEach(item => {
          if (item.count !== undefined) {
            counts[item.key] = item.count
          }
        })
      }
    }

    return counts
  }

  /**
   * Checks if data is available
   */
  @computed
  get hasData(): boolean {
    return this.chartData.length > 0
  }

  /**
   * Gets the top 5 denial codes in order
   */
  @computed
  get top5DenialCodes(): string[] {
    return this.chartData.slice(0, 5).map(dataPoint => dataPoint.key)
  }

  /**
   * Gets the total amount across all denial codes
   */
  @computed
  get totalAmount(): number {
    return this.chartData.reduce(
      (sum, dataPoint) => sum + (dataPoint.value as number),
      0
    )
  }

  /**
   * Gets the total count across all denial codes
   */
  @computed
  get totalCount(): number {
    return Object.values(this.countData).reduce((sum, count) => sum + count, 0)
  }

  /**
   * Gets the formatted total amount for display (non-compact)
   */
  getTotalAmountFormatted(): string {
    return this.t('common.currency', { amount: this.totalAmount })
  }

  /**
   * Gets the formatted total amount for display (compact)
   */
  getTotalAmountFormattedCompact(): string {
    return this.t('common.currencyCompact', { amount: this.totalAmount })
  }

  /**
   * Gets the formatted total count for display (non-compact)
   */
  getTotalCountFormatted(): string {
    return this.t('common.number', { value: this.totalCount })
  }

  /**
   * Gets the formatted total count for display (compact)
   */
  getTotalCountFormattedCompact(): string {
    return this.t('common.numberCompact', { value: this.totalCount })
  }

  /**
   * Private Methods
   */

  /**
   * Creates the request body for the denial codes API
   */
  protected _createRequest(): DashboardDomain.DenialCodeRequest {
    const organizationIds = this.stores.organizationFilterStore.ids || []

    const request: DashboardDomain.DenialCodeRequest = {
      dateRange: this.stores.dashboardStore.dateRangeForStorage,
      organizationIds,
      series: {},
      topN: this._topN
    }

    return request
  }

  /**
   * Fetches the widget data from the API
   */
  protected async _fetchWidgetData(
    request: DashboardDomain.DenialCodeRequest
  ): Promise<DashboardDomain.DenialCodeResponse> {
    return await this.environment.kpiRestService.getDenialCode(request)
  }
}
