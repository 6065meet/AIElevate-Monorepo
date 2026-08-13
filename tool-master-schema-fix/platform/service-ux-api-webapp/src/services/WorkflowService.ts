import type { ClaimDomain } from '@/library-common-resources/validators/domains/Claim'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'

export class WorkflowService extends BaseEnvironment {
  /**
   * Enhances error messages with API response data for better upstream error visibility
   */
  private enhanceError(error: any): Error {
    if (error.response?.data?.detail) {
      error.message = JSON.stringify(error.response.data.detail)
    }
    return error
  }

  /**
   * GET /workflow/api/v1/activities/claims/{claimId}
   * Returns: ClaimDomain.ClaimLogsGetResponse
   */
  async getClaimActivities(
    claimId: string,
    requestId?: string,
    userId?: string
  ): Promise<ClaimDomain.ClaimLogsGetResponse> {
    const url = `${this.appConfig.apiGatewayUrl}/workflow/api/v1/activities/claims/${encodeURIComponent(claimId)}`

    try {
      this.logger.info({
        message: 'Fetching claim activities from workflow service',
        requestId: requestId || 'unknown',
        userId: userId || 'unknown',
        metadata: {
          claimId,
          url
        }
      })

      const response = await this.environment.fetchClient.get(url)

      this.logger.info({
        message: 'Successfully retrieved claim activities',
        requestId: requestId || 'unknown',
        userId: userId || 'unknown',
        metadata: {
          claimId,
          activitiesCount: Array.isArray(response.data)
            ? response.data.length
            : 0
        }
      })

      return response.data
    } catch (error) {
      this.logger.error({
        message: 'Gateway call failed while getting claim activities',
        requestId: requestId || 'unknown',
        userId: userId || 'unknown',
        metadata: {
          claimId,
          error: error instanceof Error ? error.message : 'Unknown error',
          url
        }
      })

      /**
       * FIXME
       * Return an empty list for the moment / MVP to not break the UI (which doesn't handle errors correctly...)
       * When removing this hack, think about removing skipped tests as well...
       */

      return []
      // throw this.enhanceError(error)
    }
  }

  async getTraceDetails(
    traceId: string,
    requestId?: string,
    userId?: string
  ): Promise<any> {
    const url = `${this.appConfig.apiGatewayUrl}/workflow/api/v1/activities/details/${encodeURIComponent(traceId)}`

    this.logger.info({
      message: 'Gateway call starting to get trace details',
      requestId: requestId || 'unknown',
      userId: userId || 'unknown',
      metadata: {
        traceId,
        url
      }
    })

    try {
      const response = await this.environment.fetchClient.get(url)

      this.logger.info({
        message: 'Gateway call successful for trace details',
        requestId: requestId || 'unknown',
        userId: userId || 'unknown',
        metadata: {
          traceId,
          url,
          status: response.status
        }
      })

      return response.data
    } catch (error) {
      this.logger.error({
        message: 'Gateway call failed while getting trace details',
        requestId: requestId || 'unknown',
        userId: userId || 'unknown',
        metadata: {
          traceId,
          error: error instanceof Error ? error.message : 'Unknown error',
          url
        }
      })
      throw this.enhanceError(error)
    }
  }

  async executeWorkflow(workflowId: string, data: any): Promise<any> {
    try {
      // Workflow execution logic here
      return { success: true, workflowId }
    } catch (error) {
      this.logger.error({
        message: 'Error executing workflow',
        error: error instanceof Error ? error.message : String(error)
      })
      throw error
    }
  }
}
