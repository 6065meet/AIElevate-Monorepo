import { computed, makeObservable } from 'mobx'
import type { z } from 'zod'
import type { ChartDataDeniedClaimsSchema } from '@/library-common-resources/validators/domains/Dashboard/entities'
import { determineChartLabels } from '@/src/components/ui/Charts/chartLabelUtils'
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
  chartData: z.infer<typeof ChartDataDeniedClaimsSchema>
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
   * Gets the print-specific title for the TOC
   */
  getPrintTitle(): string {
    const key = `${this.translationNS}.printTitle`
    if (this.tExists(key)) return this.tUnsafe(key)
    return this.getTitle()
  }

  /**
   * Computed Properties
   */

  /**
   * Gets the bucket type from the response
   */
  @computed
  get bucketType():
    | z.infer<typeof ChartDataDeniedClaimsSchema>['dateRangeBucketType']
    | undefined {
    return this.$entity?.chartData?.dateRangeBucketType
  }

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

    // Extended type to include temporary bucket date fields
    type ExtendedChartDataPoint = ChartDataPoint & {
      bucketLabelStartDate?: string
      bucketLabelEndDate?: string
    }

    // Extract bucket metadata for label calculation
    const bucketData = response.chartData.data.map(bucket => ({
      bucketLabel: bucket.bucketLabel,
      bucketLabelStartDate: bucket.bucketLabelStartDate,
      bucketLabelEndDate: bucket.bucketLabelEndDate
    }))

    // Calculate the correct tick labels based on bucket type
    const { labels } = determineChartLabels(
      bucketData,
      response.chartData.dateRangeBucketType
    )

    // Transform each bucket into a chart data point
    return response.chartData.data.map((bucket, index) => {
      // Create the base data point with key, formatted tick label, and date range info
      const dataPoint: ExtendedChartDataPoint = {
        key: bucket.bucketLabel,
        tick: labels[index] || bucket.bucketLabel,
        bucketLabelStartDate: bucket.bucketLabelStartDate,
        bucketLabelEndDate: bucket.bucketLabelEndDate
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
   * Maps bucket labels to payer names to denied claim counts
   */
  @computed
  get countData(): Map<string, Record<string, number>> {
    const response = this.$entity

    if (!response?.chartData?.data || !Array.isArray(response.chartData.data)) {
      return new Map()
    }

    const countMap = new Map<string, Record<string, number>>()

    response.chartData.data.forEach(bucket => {
      // Use the bucket label as the key (will be updated by chart to match displayed labels)
      const payerCounts: Record<string, number> = {}

      bucket.data.forEach(payerData => {
        payerCounts[payerData.payer] = payerData.deniedClaims ?? 0
      })

      countMap.set(bucket.bucketLabel, payerCounts)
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
    const organizationIds = this.stores.organizationFilterStore.ids || []

    const request: DeniedClaimsExpandedRequest = {
      dateRange: this.stores.dashboardStore.dateRangeForStorage,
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
    return await this.environment.kpiRestService.getDeniedClaimsExpanded(
      request
    )
  }
}
