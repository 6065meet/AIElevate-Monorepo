import { EmailDigestDomain } from '@/library-common-resources/validators/domains/EmailDigest'
import { Endpoint } from '@/src/types/endpoints'
import RestServiceBase from './RestServiceBase'

/**
 * REST service for email digest-related API operations
 * Provides methods for retrieving and managing email digest schedulers
 */
export default class EmailDigestRestService extends RestServiceBase {
  /**
   * Retrieves a list of email digest schedulers with optional query parameters for filtering and sorting
   *
   * @param queryParams - Optional URLSearchParams for filtering, sorting, and pagination
   */
  async getSchedulers(
    queryParams?: URLSearchParams
  ): Promise<EmailDigestDomain.EmailDigestSchedulersGetResponse> {
    return this.get({
      endpoint: Endpoint.GET_EMAIL_DIGEST_SCHEDULERS,
      request: {},
      requestSchema: undefined,
      responseSchema:
        EmailDigestDomain.validators.EmailDigestSchedulersGetResponseSchema,
      queryParams
    })
  }

  /**
   * Retrieves a specific email digest scheduler by ID
   */
  async getSchedulerById(
    schedulerId: string
  ): Promise<EmailDigestDomain.EmailDigestSchedulers> {
    return this.get({
      endpoint: Endpoint.GET_EMAIL_DIGEST_SCHEDULER,
      request: {},
      requestSchema: undefined,
      responseSchema: EmailDigestDomain.validators.EmailDigestSchedulersSchema,
      tokens: { schedulerId }
    })
  }

  /**
   * Creates a new email digest scheduler
   */
  async createScheduler(
    data: EmailDigestDomain.EmailDigestSchedulersCreateRequest
  ): Promise<EmailDigestDomain.EmailDigestSchedulers> {
    return this.post({
      endpoint: Endpoint.POST_EMAIL_DIGEST_SCHEDULER,
      request: data,
      requestSchema:
        EmailDigestDomain.validators.EmailDigestSchedulersCreateRequestSchema,
      responseSchema: EmailDigestDomain.validators.EmailDigestSchedulersSchema
    })
  }

  /**
   * Updates an existing email digest scheduler
   */
  async updateScheduler(
    schedulerId: string,
    data: EmailDigestDomain.EmailDigestSchedulersUpdateRequest
  ): Promise<EmailDigestDomain.EmailDigestSchedulers> {
    return this.put({
      endpoint: Endpoint.PUT_EMAIL_DIGEST_SCHEDULER,
      request: data,
      requestSchema:
        EmailDigestDomain.validators.EmailDigestSchedulersUpdateRequestSchema,
      responseSchema: EmailDigestDomain.validators.EmailDigestSchedulersSchema,
      tokens: { schedulerId }
    })
  }

  /**
   * Deletes an email digest scheduler
   */
  async deleteScheduler(
    schedulerId: string
  ): Promise<EmailDigestDomain.EmailDigestSchedulersDeleteResponse> {
    return this.delete({
      endpoint: Endpoint.DELETE_EMAIL_DIGEST_SCHEDULER,
      request: {},
      requestSchema: undefined,
      responseSchema:
        EmailDigestDomain.validators.EmailDigestSchedulersDeleteResponseSchema,
      tokens: { schedulerId }
    })
  }

  /**
   * Retrieves a public report by ID and access token (no auth required)
   */
  async getPublicReport(
    reportId: string,
    accessToken: string
  ): Promise<EmailDigestDomain.EmailDigestReportsPublicResponse> {
    const queryParams = new URLSearchParams({ access_token: accessToken })
    return this.get({
      endpoint: Endpoint.GET_EMAIL_DIGEST_PUBLIC_REPORT,
      request: {},
      requestSchema: undefined,
      responseSchema:
        EmailDigestDomain.validators.EmailDigestReportsPublicResponseSchema,
      tokens: { reportId },
      queryParams
    })
  }

  /**
   * Retrieves full public report details (including report_data) by ID and access token.
   * Used by the interactive landing page to hydrate widgets without re-fetching.
   */
  async getPublicReportDetails(
    reportId: string,
    accessToken: string
  ): Promise<EmailDigestDomain.EmailDigestReportsPublicReportDetails> {
    const queryParams = new URLSearchParams({ access_token: accessToken })
    return this.get({
      endpoint: Endpoint.GET_EMAIL_DIGEST_PUBLIC_REPORT_DETAILS,
      request: {},
      requestSchema: undefined,
      responseSchema:
        EmailDigestDomain.validators
          .EmailDigestReportsPublicReportDetailsSchema,
      tokens: { reportId },
      queryParams
    })
  }

  /**
   * Retrieves a paginated list of generated email digest reports
   */
  async getReports(
    queryParams?: URLSearchParams
  ): Promise<EmailDigestDomain.EmailDigestReportsGetResponse> {
    return this.get({
      endpoint: Endpoint.GET_EMAIL_DIGEST_REPORTS,
      request: {},
      requestSchema: undefined,
      responseSchema:
        EmailDigestDomain.validators.EmailDigestReportsGetResponseSchema,
      queryParams
    })
  }

  /**
   * Creates a temporary preview scheduler and generates a preview report without sending emails.
   * Returns a reportId and accessToken that can be used to open the interactive report page.
   */
  async createSchedulerPreview(
    data: EmailDigestDomain.EmailDigestSchedulersCreateRequest
  ): Promise<EmailDigestDomain.EmailDigestSchedulerPreviewResponse> {
    return this.post({
      endpoint: Endpoint.POST_EMAIL_DIGEST_SCHEDULER_PREVIEW,
      request: data,
      requestSchema:
        EmailDigestDomain.validators.EmailDigestSchedulersCreateRequestSchema,
      responseSchema:
        EmailDigestDomain.validators.EmailDigestSchedulerPreviewResponseSchema
    })
  }
}
