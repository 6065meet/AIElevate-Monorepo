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
}
