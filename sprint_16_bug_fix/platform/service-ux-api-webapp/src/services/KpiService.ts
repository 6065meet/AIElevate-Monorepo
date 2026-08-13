import { ValidationError } from '@/library-common-resources/errors/exceptions'
import type { DashboardDomain } from '@/library-common-resources/validators/domains/Dashboard'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import type { EnvironmentContainer } from '@/src/environment/EnvironmentContainer'

export type KpiHandler = (
  body: DashboardDomain.DashboardKpiGetRequest
) => Promise<DashboardDomain.DashboardKpiGetResponse>

export class KpiService extends BaseEnvironment {
  private readonly handlers: Record<DashboardDomain.Kpi, KpiHandler>

  constructor(environmentContainer: EnvironmentContainer) {
    super(environmentContainer)

    this.handlers = {
      total_revenue: this.handleTotalRevenue,
      potential_revenue: this.handlePotentialRevenue,
      denied_claims: this.handleDeniedClaims,
      claim_value: this.handleClaimValue,
      revenue_recollection_rate: this.handleRecollectionRate,
      accounts_receivable: this.handleAccountsReceivable,
      write_off_ratio: this.handleWriteOffRatio
    } satisfies Record<DashboardDomain.Kpi, KpiHandler>
  }

  /**
   * Routes KPI to its handler.
   */
  async getResults(
    kpi: DashboardDomain.Kpi,
    body: DashboardDomain.DashboardKpiGetRequest
  ): Promise<DashboardDomain.DashboardKpiGetResponse> {
    const handler = this.handlers[kpi]
    if (!handler) {
      throw new ValidationError(`Unsupported KPI: ${kpi}`)
    }

    try {
      return await handler(body)
    } catch (err) {
      this.logger.error({
        message: 'KPI handler failed',
        error: err instanceof Error ? err.message : String(err),
        metadata: { kpi }
      })
      throw err
    }
  }

  // Handlers per KPI

  private handleTotalRevenue: KpiHandler = async body => {
    return await this.environment.kpiHelperService.simpleEsQuery(
      body,
      'services.payment.paid_amount', // Nested
      'currency',
      'total_revenue'
    )
  }

  private handlePotentialRevenue: KpiHandler = async body => {
    return await this.environment.kpiHelperService.simpleEsQuery(
      body,
      'services.payment.potential_amount', // Nested
      'currency',
      'potential_revenue'
    )
  }

  private handleDeniedClaims: KpiHandler = async body => {
    // Calculation is based on services.payment.denied_amount > 0
    return await this.environment.kpiHelperService.totalClaims(
      body,
      'denied_claims'
    )
  }

  private handleClaimValue: KpiHandler = async body => {
    return await this.environment.kpiHelperService.simpleEsQuery(
      body,
      'services.payment.billed_amount', // Nested
      'currency',
      'claim_value'
    )
  }

  private handleRecollectionRate: KpiHandler = async body => {
    return await this.environment.kpiHelperService.simpleEsQuery(
      body,
      'revenue_recollection_rate',
      'percentage',
      'revenue_recollection_rate'
    )
  }

  private handleAccountsReceivable: KpiHandler = async body => {
    return await this.environment.kpiHelperService.simpleEsQuery(
      body,
      'accounts_receivable',
      'days',
      'accounts_receivable'
    )
  }

  private handleWriteOffRatio: KpiHandler = async body => {
    return await this.environment.kpiHelperService.simpleEsQuery(
      body,
      'write_off_ratio',
      'percentage',
      'write_off_ratio'
    )
  }
}
