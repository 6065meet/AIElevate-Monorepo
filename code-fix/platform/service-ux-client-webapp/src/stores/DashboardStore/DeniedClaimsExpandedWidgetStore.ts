import { DateTime } from 'luxon'
import { computed, makeObservable } from 'mobx'
import type { ChartDataPoint } from '@/src/components/ui/Charts/interfaces'
import type { RootStore } from '@/src/stores/RootStore'
import { DashboardBaseWidgetStore } from './DashboardBaseWidgetStore'

/**
 * Request type for denied claims expanded endpoint
 * Note: This should be added to DashboardDomain in library-common-resources
 */
type DeniedClaimsExpandedRequest = {
  dateRange: {
    start: string
    end: string
  }
  organizationIds: string[]
}

/**
 * Response type for denied claims expanded endpoint
 * Note: This should be added to DashboardDomain in library-common-resources
 */
type DeniedClaimsExpandedResponse = {
  chartData: {
    data: Array<{
      bucketLabel: string
      data: Array<{
        payer: string
        amount: number
        deniedClaims: number
      }>
    }>
  }
}

/**
 * Options interface for DeniedClaimsExpandedWidgetStore
 */
interface DeniedClaimsExpandedWidgetStoreOptions {
  id: 'denied_claims_expanded'
}

/**
 * Store for managing denied claims expanded widget data with stacked time series by top 5 payers
 */
export class DeniedClaimsExpandedWidgetStore extends DashboardBaseWidgetStore<
  DeniedClaimsExpandedRequest,
  DeniedClaimsExpandedResponse,
  DeniedClaimsExpandedWidgetStoreOptions
> {
  /**
   * Constructor
   */
  constructor(
    rootStore: RootStore,
    options: DeniedClaimsExpandedWidgetStoreOptions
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
   * Gets the chart data formatted for the DeniedClaimsExpandedChart component
   * Transforms API response buckets into chart data points with formatted date labels
   */
  @computed
  get chartData(): ChartDataPoint[] {
    const response = this.$entity

    if (!response?.chartData?.data || !Array.isArray(response.chartData.data)) {
      return []
    }

    // Transform each bucket into a chart data point
    return response.chartData.data.map(bucket => {
      // Format the bucket label (ISO date in UTC) as a readable date
      // Keep in UTC to avoid timezone shifts that could change the date
      const dateTime = DateTime.fromISO(bucket.bucketLabel, { zone: 'utc' })
      const formattedDate = dateTime.isValid
        ? dateTime.toFormat('MMM d, yyyy')
        : bucket.bucketLabel

      // Create the base data point with key and display label
      const dataPoint: ChartDataPoint = {
        key: bucket.bucketLabel,
        tick: formattedDate
      }

      // Add each payer's amount as a separate property
      bucket.data.forEach(payerData => {
        dataPoint[payerData.payer] = payerData.amount
      })

      return dataPoint
    })
  }

  /**
   * Gets the count data for tooltips
   * Maps formatted dates to payer names to denied claim counts
   */
  @computed
  get countData(): Map<string, Record<string, number>> {
    const response = this.$entity

    if (!response?.chartData?.data || !Array.isArray(response.chartData.data)) {
      return new Map()
    }

    const countMap = new Map<string, Record<string, number>>()

    response.chartData.data.forEach(bucket => {
      // Format the bucket label consistently with chartData
      const dateTime = DateTime.fromISO(bucket.bucketLabel, { zone: 'utc' })
      const formattedDate = dateTime.isValid
        ? dateTime.toFormat('MMM d, yyyy')
        : bucket.bucketLabel

      const payerCounts: Record<string, number> = {}

      bucket.data.forEach(payerData => {
        payerCounts[payerData.payer] = payerData.deniedClaims
      })

      countMap.set(formattedDate, payerCounts)
    })

    return countMap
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
   */
  protected _createRequest(): DeniedClaimsExpandedRequest {
    const organizationIds =
      this.rootStore.stores.organizationFilterStore.ids || []

    const request: DeniedClaimsExpandedRequest = {
      dateRange: this.rootStore.stores.dashboardStore.dateRangeForStorage,
      organizationIds: organizationIds
    }

    return request
  }

  /**
   * Fetches the widget data from the API
   */
  protected async _fetchWidgetData(
    request: DeniedClaimsExpandedRequest
  ): Promise<DeniedClaimsExpandedResponse> {
    return await this.rootStore.environment.kpiRestService.getDeniedClaimsExpanded(
      request
    )
  }
}
