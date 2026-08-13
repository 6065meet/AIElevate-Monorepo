import { DashboardDomain } from '@/library-common-resources/validators/domains/Dashboard'
import {
  type DateRange,
  FullDayDateRangeSchema
} from '@/library-common-resources/validators/utils/dates'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import {
  kpiOrganizationIdsValidation,
  validateOrgId
} from '../lib/routes-helper-functions'

export class KpiController extends BaseEnvironment {
  /**
   * Retrieve KPI results for the welcome message.
   */
  async getWelcomeKPI(
    organizationsIds: string[] | undefined,
    dateRange: DateRange,
    options: {
      messageType?: DashboardDomain.DashboardWelcomeKPIMessageType
    }
  ): Promise<DashboardDomain.DashboardWelcomeKpiGetResponse> {
    const organizationIds = await validateOrgId(
      this.environment,
      organizationsIds
    )

    const results = await this.environment.kpiWelcomeService.getWelcomeKPI(
      organizationIds,
      dateRange,
      options
    )

    return results
  }

  /**
   * Retrieve KPI results.
   */
  async getKPIResults(
    kpi: DashboardDomain.Kpi,
    body: DashboardDomain.DashboardKpiGetRequest
  ): Promise<DashboardDomain.DashboardKpiGetResponse> {
    const normalizedBody: DashboardDomain.DashboardKpiGetRequest = {
      ...body,
      organizationIds: await kpiOrganizationIdsValidation(
        this.environment,
        body.organizationIds
      ),
      dateRange: FullDayDateRangeSchema.parse(body.dateRange),
      comparison: body.comparison
        ? FullDayDateRangeSchema.parse(body.comparison)
        : undefined
    }

    const results = await this.environment.kpiService.getResults(
      kpi,
      normalizedBody
    )

    if (!normalizedBody.comparison) {
      return DashboardDomain.validators.DashboardKpiGetResponseSchema.parse(
        results
      )
    }

    const comparisonResults = await this.environment.kpiService.getResults(
      kpi,
      {
        dateRange: normalizedBody.comparison,
        organizationIds: normalizedBody.organizationIds,
        series: undefined,
        operation: normalizedBody.operation
      }
    )

    const constructedResults: DashboardDomain.DashboardKpiGetResponse = {
      currentValue:
        'currentValue' in results
          ? results.currentValue
          : { value: 0, unit: 'count' },
      comparisonValue:
        'currentValue' in comparisonResults
          ? comparisonResults.currentValue
          : { value: 0, unit: 'count' },
      chartData: 'chartData' in results ? results.chartData : undefined,
      breakdownData:
        'breakdownData' in results ? results.breakdownData : undefined
    }

    return DashboardDomain.validators.DashboardKpiGetResponseSchema.parse(
      constructedResults
    )
  }

  async getDenialCode(
    body: DashboardDomain.DenialCodeRequest
  ): Promise<DashboardDomain.DenialCodeResponse> {
    const normalizedBody: DashboardDomain.DenialCodeRequest = {
      ...body,
      organizationIds: await kpiOrganizationIdsValidation(
        this.environment,
        body.organizationIds
      )
    }

    const results =
      await this.environment.kpiHelperService.denialCodes(normalizedBody)

    return results
  }

  async getDeniedClaimsExpanded(
    body: DashboardDomain.DeniedClaimsExpandedRequest
  ): Promise<DashboardDomain.DeniedClaimsExpandedResponse> {
    const normalizedBody: DashboardDomain.DeniedClaimsExpandedRequest = {
      ...body,
      organizationIds: await kpiOrganizationIdsValidation(
        this.environment,
        body.organizationIds
      )
    }

    const results =
      await this.environment.kpiHelperService.deniedClaimsExpanded(
        normalizedBody
      )

    return results
  }
}
