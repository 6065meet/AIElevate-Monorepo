import { isDefined } from '@/library-common-resources/utils/predicates'
import { DashboardDomain } from '@/library-common-resources/validators/domains/Dashboard'
import { ChartDataGroupBySchema } from '@/library-common-resources/validators/domains/Dashboard/entities'
import type { ChartDataBaseEntity } from '@/src/entities/charts/ChartDataBaseEntity'
import { ChartDataEntity } from '@/src/entities/charts/ChartDataEntity'
import { ChartDataGroupByEntity } from '@/src/entities/charts/ChartDataGroupByEntity'
import type { RootStore } from '@/src/stores/RootStore'

/**
 * Encapsulates KPI response data and logic, providing convenient getters and helpers.
 */
export class KPIResponseBodyEntity {
  protected _data: DashboardDomain.DashboardKpiGetResponse // IF we add a setter for this, or update it anywhere in this class, we must also set _chartDataEntity to undefined when it gets changed
  protected _kpi: DashboardDomain.Kpi
  protected _chartDataEntity?: ChartDataBaseEntity
  protected _rootStore: RootStore

  constructor(
    kpi: DashboardDomain.Kpi,
    data: DashboardDomain.DashboardKpiGetResponse,
    rootStore: RootStore
  ) {
    this._kpi = kpi
    this._data = data
    this._rootStore = rootStore
  }

  /**
   * Returns the current value object.
   */
  public get currentValue(): DashboardDomain.Value | null | undefined {
    return this._data.currentValue
  }

  /**
   * Returns the comparison value object.
   */
  public get comparisonValue(): DashboardDomain.Value | null | undefined {
    return this._data.comparisonValue
  }

  /**
   * Returns the chart data (if any).
   */
  public get chartData(): ChartDataBaseEntity | undefined {
    if (!this._data?.chartData) return undefined
    if (!this._chartDataEntity) {
      // lazy initialization of _chartDataEntity
      const parsedAsChartData =
        DashboardDomain.validators.ChartDataSchema.safeParse(
          this._data.chartData
        )
      if (parsedAsChartData.success)
        this._chartDataEntity = ChartDataEntity.createEntity(
          parsedAsChartData.data,
          this._rootStore
        )
      else {
        const parsedAsChartDataGroupBy = ChartDataGroupBySchema.safeParse(
          this._data.chartData
        )
        if (parsedAsChartDataGroupBy.success)
          this._chartDataEntity = ChartDataGroupByEntity.createEntity(
            parsedAsChartDataGroupBy.data,
            this._rootStore
          )
        else
          throw new Error(
            `Invalid chart data, could not parse as DashboardDomain.validators.ChartDataSchema or ChartDataGroupBySchema: ${JSON.stringify(this._data.chartData)}`
          )
      }
    }
    return this._chartDataEntity
  }

  /**
   * Returns the breakdown data (this is NOT related to the chartData, only the breakdownData object)
   */
  public get breakdownData(): ChartDataGroupByEntity | undefined {
    if (!this._data.breakdownData) return undefined
    return ChartDataGroupByEntity.createEntity(
      this._data.breakdownData,
      this._rootStore
    )
  }

  /**
   * Returns the unit of the current value.
   */
  public get unit(): DashboardDomain.Value['unit'] | undefined {
    return this._data.currentValue?.unit
  }

  /**
   * Returns the numeric value of the current value.
   */
  public get value(): DashboardDomain.Value['value'] | undefined {
    return this._data.currentValue?.value
  }

  /**
   * Returns the numeric value of the comparison value.
   */
  public get comparison(): DashboardDomain.Value['value'] | undefined {
    return this._data.comparisonValue?.value
  }

  /**
   * Returns the difference between current and comparison value (if both exist).
   */
  public get comparisonChange(): DashboardDomain.Value['value'] | undefined {
    if (!isDefined(this.value) || !isDefined(this.comparison)) return undefined
    return this.value - this.comparison
  }

  /**
   * Returns the percentage change between current and comparison value (if both exist).
   * Returns 1 for 100%, .5 for 50%, etc, so that translation can work with this
   */
  public get comparisonChangePercent(): number | undefined {
    const current = this.value
    const comparison = this.comparison
    if (!isDefined(current) || !isDefined(comparison)) return undefined
    return this.getChangePercentage(comparison, current)
  }

  /**
   * Returns the change status ('increase', 'decrease', 'static').
   */
  public get comparisonChangeStatus(): 'increase' | 'decrease' | 'static' {
    const diff = this.comparisonChange
    if (diff === undefined || diff === null) return 'static'
    if (diff > 0) return 'increase'
    if (diff < 0) return 'decrease'
    return 'static'
  }

  /**
   * Returns true if there is a comparison change and the change is considered good for this KPI.
   */
  public get isChangeGood(): boolean {
    const changeStatus = this.comparisonChangeStatus
    if (changeStatus === 'static') return false // no change is not considered good for any KPI
    // The logic here depends on the specific KPI, as some KPIs are better when they increase,
    // while others are better when they decrease. We handle each KPI case accordingly.
    switch (this._kpi) {
      case 'revenue_recollection_rate': // Revenue Recollection Rate
      case 'potential_revenue': // Potential Revenue
      case 'total_revenue': // Total Revenue
        // For these KPIs, an increase in the comparison value is considered good
        // because it means we are improving the metric (e.g., increasing revenue)
        return changeStatus === 'increase'
      case 'accounts_receivable': // Days in Accounts Receivable
      case 'write_off_ratio': // Write-Off Ratio
      case 'denied_claims': // Denied Claims per Payer
      case 'claim_value': // Claim DashboardDomain.Value by Payer
        // For these KPIs, a decrease in the comparison value is considered good
        // because it means we are improving the metric (e.g., reducing denied claims)
        // or reducing the write-off ratio, etc.
        return changeStatus === 'decrease'
      default: {
        const _exhaustiveCheck: never = this._kpi
        console.warn(
          `KPI ${this._kpi} does not have a defined isChangeGood logic, returning true by default`
        )
        // If we don't have a specific logic for this KPI, we assume the change is good
        // This is a fallback and should be used with caution
        return true
      }
    }
  }

  /**
   * Static
   */

  public static createEntity(
    kpi: DashboardDomain.Kpi,
    response: DashboardDomain.DashboardKpiGetResponse,
    rootStore: RootStore
  ) {
    return new KPIResponseBodyEntity(kpi, response, rootStore)
  }

  /**
   * Private
   */
  private getChangePercentage(
    oldValue: number,
    newValue: number
  ): number | undefined {
    if (oldValue === newValue) return 0 // no change
    if (oldValue === 0) return undefined // avoid division by zero
    return (newValue - oldValue) / Math.abs(oldValue)
  }
}
