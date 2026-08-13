import { z } from 'zod'
import { DashboardDomain } from '@/library-common-resources/validators/domains/Dashboard'
import { Endpoint } from '@/src/types/endpoints'
import RestServiceBase from './RestServiceBase'

/**
 * Temporary schemas for denied claims expanded endpoint
 * TODO: Move these to library-common-resources/validators/domains/Dashboard/
 * These follow the same pattern as DenialCodeRequest/Response
 */
const DeniedClaimsExpandedRequestSchema = z.object({
  dateRange: z.object({
    start: z.string(),
    end: z.string()
  }),
  organizationIds: z.array(z.string())
})

const DeniedClaimsExpandedResponseSchema = z.object({
  chartData: z.object({
    data: z.array(
      z.object({
        bucketLabel: z.string(),
        data: z.array(
          z.object({
            payer: z.string(),
            amount: z.number(),
            deniedClaims: z.number()
          })
        )
      })
    )
  })
})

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

  /**
   * Fetches denial code data for bar chart widget
   */
  async getDenialCode(
    request: DashboardDomain.DenialCodeRequest
  ): Promise<DashboardDomain.DenialCodeResponse> {
    return this.post({
      endpoint: Endpoint.DENIAL_CODE,
      request,
      requestSchema: DashboardDomain.validators.DenialCodeRequestSchema,
      responseSchema: DashboardDomain.validators.DenialCodeResponseSchema
    })
  }

  /**
   * Fetches denied claims expanded data for time series chart by top 5 payers
   * TODO: Add DeniedClaimsExpandedRequest and DeniedClaimsExpandedResponse to library-common-resources
   * TODO: Add validators DeniedClaimsExpandedRequestSchema and DeniedClaimsExpandedResponseSchema to DashboardDomain
   */
  async getDeniedClaimsExpanded(request: {
    dateRange: { start: string; end: string }
    organizationIds: string[]
  }): Promise<{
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
  }> {
    return this.post({
      endpoint: Endpoint.DENIED_CLAIMS_EXPANDED,
      request,
      requestSchema: DeniedClaimsExpandedRequestSchema,
      responseSchema: DeniedClaimsExpandedResponseSchema
    })
  }
}
