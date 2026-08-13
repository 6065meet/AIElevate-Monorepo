import { DashboardDomain } from '@/library-common-resources/validators/domains/Dashboard'
import { Endpoint } from '@/src/types/endpoints'
import RestServiceBase from './RestServiceBase'

/**
 * REST service for handling KPI-related API calls and welcome data requests
 */
export default class KPIRestService extends RestServiceBase {
  /**
   * Public API Methods
   */

  /**
   * Retrieves KPI data for a specific KPI key with request parameters
   */
  async getKpi(
    kpi: DashboardDomain.Kpi,
    request: DashboardDomain.DashboardKpiGetRequest
  ): Promise<DashboardDomain.DashboardKpiGetResponse> {
    return this.post({
      endpoint: Endpoint.KPI,
      tokens: { kpi },
      request,
      requestSchema: DashboardDomain.validators.DashboardKpiGetRequestSchema,
      responseSchema: DashboardDomain.validators.DashboardKpiGetResponseSchema
    })
  }

  /**
   * Fetches welcome middleware data and validates the response
   */
  async getWelcome(
    request: DashboardDomain.DashboardWelcomeKpiGetRequest
  ): Promise<DashboardDomain.DashboardWelcomeKpiGetResponse> {
    const responseBody = await this.post({
      endpoint: Endpoint.WELCOME,
      request,
      requestSchema:
        DashboardDomain.validators.DashboardWelcomeKpiGetRequestSchema,
      responseSchema:
        DashboardDomain.validators.DashboardWelcomeKpiGetResponseSchema
    })

    if (!responseBody) {
      throw new Error('Missing data')
    }

    return responseBody
  }
}
