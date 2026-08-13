import { computed, makeObservable } from 'mobx'
import type { z } from 'zod'
import type { ChartDataDeniedClaimsSchema } from '@/library-common-resources/validators/domains/Dashboard/entities'
import { determineChartLabels } from '@/src/components/ui/Charts/chartLabelUtils'
import type { ChartDataPoint } from '@/src/components/ui/Charts/interfaces'
import { chartColors } from '@/src/libs/charts/chartColors'
import { isDataKey } from '@/src/libs/charts/chartUtils'
import type { RootStore } from '@/src/stores/RootStore'
import { DashboardBaseWidgetStore } from './DashboardBaseWidgetStore'

type DeniedClaimsExpandedRequest = {
  dateRange: {
    start: string
    end: string
  }
  organizationIds: string[]
}

type DeniedClaimsExpandedResponse = {
  chartData: z.infer<typeof ChartDataDeniedClaimsSchema>
}

interface DeniedClaimsExpandedWidgetStoreOptions {
  id: 'denied_claims_expanded'
}

/** Per-payer data needed to render a column in the print table. */
export type PayerTableData = {
  payerName: string
  color: string
  bucketAmounts: Record<string, number>
  bucketCounts: Record<string, number>
  totalAmount: number
  totalCount: number
}

/** Per-bucket row data for the print table. */
export type PayerTableRow = {
  bucket: string
  formattedLabel: string
  payerAmounts: number[]
  payerCounts: number[]
  rowTotalAmount: number
  rowTotalCount: number
}

type ExtendedChartDataPoint = ChartDataPoint & {
  bucketLabelStartDate?: string
  bucketLabelEndDate?: string
}

/**
 * Store for managing denied claims expanded widget data with stacked time series by top 5 payers.
 */
export class DeniedClaimsExpandedWidgetStore extends DashboardBaseWidgetStore<
  DeniedClaimsExpandedRequest,
  DeniedClaimsExpandedResponse,
  DeniedClaimsExpandedWidgetStoreOptions
> {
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
   * Gets the print-specific title for the TOC.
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
   * Gets the bucket type from the response.
   */
  @computed
  get bucketType():
    | z.infer<typeof ChartDataDeniedClaimsSchema>['dateRangeBucketType']
    | undefined {
    return this.$entity?.chartData?.dateRangeBucketType
  }

  /**
   * Gets chart data points with formatted tick labels and per-payer amounts.
   */
  @computed
  get chartData(): ExtendedChartDataPoint[] {
    const response = this.$entity

    if (!response?.chartData?.data || !Array.isArray(response.chartData.data)) {
      return []
    }

    const bucketData = response.chartData.data.map(bucket => ({
      bucketLabel: bucket.bucketLabel,
      bucketLabelStartDate: bucket.bucketLabelStartDate,
      bucketLabelEndDate: bucket.bucketLabelEndDate
    }))

    const { labels } = determineChartLabels(
      bucketData,
      response.chartData.dateRangeBucketType,
      { alwaysIncludeYear: true }
    )

    return response.chartData.data.map((bucket, index) => {
      const dataPoint: ExtendedChartDataPoint = {
        key: bucket.bucketLabel,
        tick: labels[index] || bucket.bucketLabel,
        bucketLabelStartDate: bucket.bucketLabelStartDate,
        bucketLabelEndDate: bucket.bucketLabelEndDate
      }

      bucket.data.forEach(payerData => {
        dataPoint[payerData.payer] = payerData.amount
      })

      return dataPoint
    })
  }

  /**
   * Maps bucket labels to payer names to denied claim counts (used by tooltip).
   */
  @computed
  get countData(): Map<string, Record<string, number>> {
    const response = this.$entity

    if (!response?.chartData?.data || !Array.isArray(response.chartData.data)) {
      return new Map()
    }

    const countMap = new Map<string, Record<string, number>>()

    response.chartData.data.forEach(bucket => {
      const payerCounts: Record<string, number> = {}
      bucket.data.forEach(payerData => {
        payerCounts[payerData.payer] = payerData.deniedClaims ?? 0
      })
      countMap.set(bucket.bucketLabel, payerCounts)
    })

    return countMap
  }

  /**
   * Maps formatted tick labels back to raw bucket keys for countData lookups.
   * Avoids per-render map construction in the chart component.
   */
  @computed
  get labelToKeyMap(): Map<string, string> {
    const map = new Map<string, string>()
    this.chartData.forEach(point => map.set(point.tick, point.key))
    return map
  }

  /**
   * Ordered payer names: respects dashboardStore.top5Payers ordering when available,
   * otherwise falls back to alphabetical. Unions payer names across all buckets so
   * payers that appear only in later buckets (sparse data) are not silently dropped.
   */
  @computed
  get orderedPayerNames(): string[] {
    if (this.chartData.length === 0) return []
    const allPayerNames = new Set<string>()
    this.chartData.forEach(point => {
      Object.keys(point)
        .filter(isDataKey)
        .forEach(k => allPayerNames.add(k))
    })
    const top5Payers = this.stores.dashboardStore.top5Payers || []
    return top5Payers.length > 0
      ? top5Payers.filter(payer => allPayerNames.has(payer))
      : Array.from(allPayerNames).sort((a, b) => a.localeCompare(b))
  }

  /**
   * Maps payer names to their assigned chart colors (consistent with chart legend order).
   */
  @computed
  get payerColorMap(): Map<string, string> {
    const map = new Map<string, string>()
    this.orderedPayerNames.forEach((payerName, index) => {
      map.set(payerName, chartColors[index % chartColors.length].line)
    })
    return map
  }

  /**
   * Per-payer aggregated data for the print table columns.
   */
  @computed
  get tablePayersData(): PayerTableData[] {
    return this.orderedPayerNames.map(payerName => {
      const bucketAmounts: Record<string, number> = {}
      const bucketCounts: Record<string, number> = {}
      let totalAmount = 0
      let totalCount = 0

      this.chartData.forEach(dataPoint => {
        const bucket = dataPoint.key
        const amountValue = dataPoint[payerName]
        const amount = typeof amountValue === 'number' ? amountValue : 0

        bucketAmounts[bucket] = amount
        totalAmount += amount

        const count = this.countData.get(bucket)?.[payerName] ?? 0
        bucketCounts[bucket] = count
        totalCount += count
      })

      return {
        payerName,
        color: this.payerColorMap.get(payerName) ?? chartColors[0].line,
        bucketAmounts,
        bucketCounts,
        totalAmount,
        totalCount
      }
    })
  }

  /**
   * Per-bucket row data for the print table, including per-payer amounts/counts and row totals.
   */
  @computed
  get tableRows(): PayerTableRow[] {
    const payersData = this.tablePayersData
    return this.chartData.map(dataPoint => {
      const bucket = dataPoint.key
      const payerAmounts = payersData.map(p => p.bucketAmounts[bucket] ?? 0)
      const payerCounts = payersData.map(p => p.bucketCounts[bucket] ?? 0)
      return {
        bucket,
        formattedLabel: dataPoint.tick || bucket,
        payerAmounts,
        payerCounts,
        rowTotalAmount: payerAmounts.reduce((sum, a) => sum + a, 0),
        rowTotalCount: payerCounts.reduce((sum, c) => sum + c, 0)
      }
    })
  }

  /** Sum of all denied amounts across all payers and buckets. */
  @computed
  get grandTotalAmount(): number {
    return this.tablePayersData.reduce((sum, p) => sum + p.totalAmount, 0)
  }

  /** Sum of all denied claim counts across all payers and buckets. */
  @computed
  get grandTotalCount(): number {
    return this.tablePayersData.reduce((sum, p) => sum + p.totalCount, 0)
  }

  /**
   * Checks if data is available.
   */
  @computed
  get hasData(): boolean {
    return this.chartData.length > 0
  }

  /**
   * Private Methods
   */

  protected _createRequest(): DeniedClaimsExpandedRequest {
    return {
      dateRange: this.stores.dashboardStore.dateRangeForStorage,
      organizationIds: this.stores.organizationsStore.ids || []
    }
  }

  protected async _fetchWidgetData(
    request: DeniedClaimsExpandedRequest
  ): Promise<DeniedClaimsExpandedResponse> {
    return await this.environment.kpiRestService.getDeniedClaimsExpanded(
      request
    )
  }
}
