import { computed, makeObservable } from 'mobx'
import type { FeedbackDomain } from '@/library-common-resources/validators/domains/Feedback'
import type { ClaimFlowServiceRecommendedAction } from '@/src/stores/ClaimFlowServiceDetailsRouteStore'
import {
  type FeedbackInput,
  FeedbackStoreBase
} from '@/src/stores/feedback/FeedbackStoreBase'
import type { RootStore } from '@/src/stores/RootStore'

/**
 * Live context the recommendation feedback store reads at submission time.
 *
 * Provided as a closure so the source-of-truth values stay on the route /
 * page store; nothing is duplicated and no manual sync is required.
 */
export interface ClaimFlowRecommendationFeedbackContext {
  serviceId: string | null
  recommendation: ClaimFlowServiceRecommendedAction | null
  claimRouteId: string | undefined
  encounterId: string | undefined
  organizationId: string | null
}

/**
 * Feedback store wired for the Claim Flow v2 service-details
 * "recommended actions" card.
 */
export class ClaimFlowRecommendationFeedbackStore extends FeedbackStoreBase {
  private readonly _contextProvider: () => ClaimFlowRecommendationFeedbackContext

  constructor(
    rootStore: RootStore,
    contextProvider: () => ClaimFlowRecommendationFeedbackContext
  ) {
    super(rootStore)
    this._contextProvider = contextProvider
    makeObservable(this)
  }

  /**
   * Computed Properties
   */

  /**
   * Whether the current context has a submittable recommendation
   */
  @computed
  get isAvailable(): boolean {
    const { serviceId, recommendation } = this._contextProvider()

    if (!serviceId || !recommendation) {
      return false
    }

    return recommendation.markdown.trim().length > 0
  }

  /**
   * Private Methods
   */

  /**
   * Builds the typed feedback request from the live context
   */
  protected _buildRequest(
    feedback: FeedbackInput
  ): FeedbackDomain.FeedbackCreateRequest | null {
    const context = this._contextProvider()
    const { serviceId, recommendation } = context

    if (!serviceId || !recommendation) {
      return null
    }

    const recommendationText = recommendation.markdown

    if (recommendationText.length === 0) {
      return null
    }

    const trimmedComment = feedback.text.trim()

    return {
      feedbackType: feedback.thumbs === 'up' ? 'positive' : 'negative',
      feature: 'claim_flow_recommendation',
      target: {
        type: 'service',
        serviceId,
        ...(context.claimRouteId ? { claimId: context.claimRouteId } : {}),
        ...(context.encounterId ? { encounterId: context.encounterId } : {})
      },
      metadata: {
        recommendationId: recommendation.id,
        recommendationText,
        ...(recommendation.title
          ? { recommendationTitle: recommendation.title }
          : {}),
        serviceId
      },
      ...(context.organizationId
        ? { organizationIds: [context.organizationId] }
        : {}),
      ...(trimmedComment.length > 0 ? { comment: trimmedComment } : {})
    }
  }
}
