import { FeedbackDomain } from '@/library-common-resources/validators/domains/Feedback'
import { Endpoint } from '@/src/types/endpoints'
import RestServiceBase from './RestServiceBase'

/**
 * REST service for the platform-wide feedback sink.
 *
 * Currently exposes a single endpoint mounted at `POST /feedback`
 * that accepts a discriminated-union request keyed by `feature`.
 */
export default class FeedbackRestService extends RestServiceBase {
  /**
   * Submits a single feedback event to the feedback sink.
   *
   * The middleware logs the entry (no Elasticsearch write yet) and responds
   * with a status enum.
   */
  async submitFeedback(
    request: FeedbackDomain.FeedbackCreateRequest
  ): Promise<FeedbackDomain.FeedbackCreateResponse> {
    return this.post({
      endpoint: Endpoint.POST_FEEDBACK,
      request,
      requestSchema: FeedbackDomain.validators.FeedbackCreateRequestSchema,
      responseSchema: FeedbackDomain.validators.FeedbackCreateResponseSchema
    })
  }
}
