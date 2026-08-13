import { computed, makeObservable } from 'mobx'
import type { DashboardDomain } from '@/library-common-resources/validators/domains/Dashboard'
import { isDataKey } from '@/src/components/ui/Charts/chartUtils'
import type { ChartDataPoint } from '@/src/components/ui/Charts/interfaces'
import type { RootStore } from '@/src/stores/RootStore'
import { DashboardBaseWidgetStore } from './DashboardBaseWidgetStore'

/**
 * Options interface for StackedBarChartWidgetStore
 */
interface StackedBarChartWidgetStoreOptions {
  id: 'denial_codes_by_payer'
}

/**
 * Store for managing stacked bar chart widget data showing top denial codes by payer
 */
export class StackedBarChartWidgetStore extends DashboardBaseWidgetStore<
  DashboardDomain.DenialCodeRequest,
  DashboardDomain.DenialCodeResponse,
  StackedBarChartWidgetStoreOptions
> {
  /**
   * Constructs a new StackedBarChartWidgetStore instance
   */
  constructor(
    rootStore: RootStore,
    options: StackedBarChartWidgetStoreOptions
  ) {
    super(rootStore, options)
    makeObservable(this)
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
   * Computed Properties
   */

  /**
   * Gets the chart data formatted for the StackedBarChart component
   * Transforms grouped data (by payer) into stacked bar format
   */
  @computed
  get chartData(): ChartDataPoint[] {
    // $entity is the DenialCodeResponse which has chartData directly
    const chartData = this.$entity?.chartData

    if (!chartData) {
      return []
    }

    // Check if chartData has the 'data' property (ChartDataGroupBy format)
    if ('data' in chartData && Array.isArray(chartData.data)) {
      // This is grouped data (ChartDataGroupBy) - transform it to stacked format
      const groupedData = chartData as DashboardDomain.ChartDataGroupBy

      // Transform grouped data into stacked format
      // Each series (payer) becomes a row on the Y-axis
      // Each dataset within the series (denial code) becomes a stacked segment
      return groupedData.data.map(series => {
        const dataPoint: ChartDataPoint = {
          key: series.label,
          tick: series.label
        }

        // Add each denial code as a separate property for stacking
        // Note: sorting is handled in the chart component based on top5DenialCodes
        series.data.forEach((dataset: DashboardDomain.DataSet) => {
          dataPoint[dataset.key] = dataset.value
        })

        return dataPoint
      })
    }

    return []
  }

  /**
   * Gets count data for tooltips showing number of claims per denial code per payer
   * Returns a Map where key is payer name and value is a record of denial code to count
   */
  @computed
  get countData(): Map<string, Record<string, number>> {
    const chartData = this.$entity?.chartData

    if (
      !chartData ||
      !('data' in chartData) ||
      !Array.isArray(chartData.data)
    ) {
      return new Map()
    }

    const groupedData = chartData as DashboardDomain.ChartDataGroupBy
    const countMap = new Map<string, Record<string, number>>()

    groupedData.data.forEach(series => {
      const payerName = series.label
      const denialCodeCounts: Record<string, number> = {}

      series.data.forEach((dataset: DashboardDomain.DataSet) => {
        // Use count if available, otherwise default to 0
        denialCodeCounts[dataset.key] = dataset.count ?? 0
      })

      countMap.set(payerName, denialCodeCounts)
    })

    return countMap
  }

  /**
   * Gets the top 5 denial codes in order by total amount
   * Uses the top 5 from the DashboardStore (DENIAL_CODES widget) to ensure consistency
   */
  @computed
  get top5DenialCodes(): string[] {
    return this.stores.dashboardStore.top5DenialCodes
  }

  /**
   * Gets the top 5 payers ordered by total denied amount
   * This ensures consistent payer ordering and color assignment across charts
   */
  @computed
  get top5Payers(): string[] {
    if (this.chartData.length === 0) {
      return []
    }

    // Calculate total amount per payer
    const payerTotals = new Map<string, number>()

    this.chartData.forEach(dataPoint => {
      const payer = dataPoint.tick
      if (typeof payer !== 'string') return

      let payerTotal = 0
      Object.keys(dataPoint).forEach(key => {
        if (isDataKey(key)) {
          const value = dataPoint[key]
          if (typeof value === 'number') {
            payerTotal += value
          }
        }
      })

      payerTotals.set(payer, payerTotal)
    })

    // Sort payers by total amount descending and return top 5
    return Array.from(payerTotals.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([payer]) => payer)
  }

  /**
   * Checks if data is available
   */
  @computed
  get hasData(): boolean {
    return this.chartData.length > 0
  }

  /**
   * Private Methods
   */

  /**
   * Creates the request body for the denial codes by payer API
   */
  protected _createRequest(): DashboardDomain.DenialCodeRequest {
    const organizationIds = this.stores.organizationFilterStore.ids || []

    const request: DashboardDomain.DenialCodeRequest = {
      dateRange: this.stores.dashboardStore.dateRangeForStorage,
      organizationIds,
      series: {
        groupBy: 'payer'
      },
      topN: 5
    }

    return request
  }

  /**
   * Fetches the widget data from the API
   */
  protected async _fetchWidgetData(
    request: DashboardDomain.DenialCodeRequest
  ): Promise<DashboardDomain.DenialCodeResponse> {
    const response =
      await this.environment.kpiRestService.getDenialCode(request)
    return response
  }
}
