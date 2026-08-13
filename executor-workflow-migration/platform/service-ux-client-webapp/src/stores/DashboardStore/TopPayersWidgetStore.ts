import { computed, makeObservable } from 'mobx'
import type { DashboardDomain } from '@/library-common-resources/validators/domains/Dashboard'
import type { ChartDataPoint } from '@/src/components/ui/Charts/interfaces'
import type { RootStore } from '@/src/stores/RootStore'
import { DashboardBaseWidgetStore } from './DashboardBaseWidgetStore'

/**
 * Options interface for TopPayersWidgetStore
 */
interface TopPayersWidgetStoreOptions {
  id: 'top_payers'
}

/**
 * Store for managing top payers widget data showing top 5 payers by denied amount
 */
export class TopPayersWidgetStore extends DashboardBaseWidgetStore<
  DashboardDomain.DeniedClaimsExpandedRequest,
  DashboardDomain.DeniedClaimsExpandedResponse,
  TopPayersWidgetStoreOptions
> {
  /**
   * Constructs a new TopPayersWidgetStore instance
   */
  constructor(rootStore: RootStore, options: TopPayersWidgetStoreOptions) {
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
   * Gets all payer data sorted by denied amount (used internally)
   */
  @computed
  private get allPayersData(): Array<[string, number]> {
    const response = this.$entity

    if (!response?.chartData?.data || !Array.isArray(response.chartData.data)) {
      return []
    }

    // Aggregate denied amounts across all time buckets for each payer
    const payerTotals = new Map<string, number>()

    response.chartData.data.forEach(bucket => {
      bucket.data.forEach(payerData => {
        const currentTotal = payerTotals.get(payerData.payer) || 0
        payerTotals.set(payerData.payer, currentTotal + payerData.amount)
      })
    })

    // Convert to array and sort by total amount descending
    return Array.from(payerTotals.entries()).sort((a, b) => b[1] - a[1])
  }

  /**
   * Gets the chart data formatted for the BarChart component (top 5)
   * Aggregates all time buckets to get total denied amount per payer, sorted descending
   */
  @computed
  get chartData(): ChartDataPoint[] {
    // Take top 5 for display
    const sortedPayers = this.allPayersData.slice(0, 5)

    // Transform to chart data format
    return sortedPayers.map(([payer, amount]) => ({
      key: payer,
      tick: payer,
      value: amount
    }))
  }

  /**
   * Gets all count data (used internally)
   */
  @computed
  private get allCountData(): Map<string, number> {
    const response = this.$entity

    if (!response?.chartData?.data || !Array.isArray(response.chartData.data)) {
      return new Map()
    }

    // Aggregate denied claim counts across all time buckets for each payer
    const payerCounts = new Map<string, number>()

    response.chartData.data.forEach(bucket => {
      bucket.data.forEach(payerData => {
        const currentCount = payerCounts.get(payerData.payer) || 0
        payerCounts.set(
          payerData.payer,
          currentCount + (payerData.deniedClaims || 0)
        )
      })
    })

    return payerCounts
  }

  /**
   * Gets count data for tooltips and table showing number of denied claims per payer (top 5)
   */
  @computed
  get countData(): Record<string, number> {
    // Convert to record, filtering to only top 5 payers from chartData
    const top5Payers = new Set(this.chartData.map(dp => dp.key))
    const result: Record<string, number> = {}

    this.allCountData.forEach((count, payer) => {
      if (top5Payers.has(payer)) {
        result[payer] = count
      }
    })

    return result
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
   * Creates the request body for the denied claims expanded API
   * Uses same endpoint as DeniedClaimsExpandedWidget but aggregates data differently
   */
  protected _createRequest(): DashboardDomain.DeniedClaimsExpandedRequest {
    const organizationIds =
      this.rootStore.stores.organizationFilterStore.ids || []

    const request: DashboardDomain.DeniedClaimsExpandedRequest = {
      dateRange: this.rootStore.stores.dashboardStore.dateRangeForStorage,
      organizationIds
    }

    return request
  }

  /**
   * Fetches the widget data from the API
   */
  protected async _fetchWidgetData(
    request: DashboardDomain.DeniedClaimsExpandedRequest
  ): Promise<DashboardDomain.DeniedClaimsExpandedResponse> {
    // Use the same endpoint as DeniedClaimsExpandedWidget
    // The data will be aggregated differently in the chartData computed property
    const result =
      await this.rootStore.environment.kpiRestService.getDeniedClaimsExpanded({
        dateRange: request.dateRange,
        organizationIds: request.organizationIds || []
      })

    // Transform the result to match the expected type
    return {
      chartData: {
        data: result.chartData.data
      }
    }
  }
}
