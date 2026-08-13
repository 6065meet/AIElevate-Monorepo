import { action, computed, makeObservable, observable } from 'mobx'
import type { FeedbackDomain } from '@/library-common-resources/validators/domains/Feedback'
import type { FeedbackSubmissionState as DesignSystemFeedbackSubmissionState } from '@/service-design-system'
import { BaseStore } from '@/src/stores/BaseStore'
import type { RootStore } from '@/src/stores/RootStore'

/**
 * Lifecycle states a feedback submission can be in.
 *
 * Re-exported from the design-system `FeedbackMechanism` so the store and
 * the component prop stay in lock-step: any change to the design-system
 * union immediately propagates here (and to consumers) without manual sync.
 */
export type FeedbackSubmissionState = DesignSystemFeedbackSubmissionState

/**
 * Shape of the user input handed back by the design-system
 * `FeedbackMechanism` component when the user clicks "Send".
 */
export interface FeedbackInput {
  thumbs: 'up' | 'down'
  text: string
}

/**
 * Maps every server-side feedback response status to a typed translation
 * key under the shared `feedback.resultByStatus.*` namespace. Update this
 * record (and the translation file) when the response enum grows; the
 * `satisfies` constraint guarantees exhaustive coverage at compile time.
 */
const RESULT_TRANSLATION_KEY_BY_STATUS = {
  success: 'feedback.resultByStatus.success'
} as const satisfies Record<
  FeedbackDomain.FeedbackResponseStatus,
  `feedback.resultByStatus.${FeedbackDomain.FeedbackResponseStatus}`
>

/**
 * Base for feedback submission stores.
 *
 * Owns the submission lifecycle (state, response status, success-message
 * resolution, dismissal) so each feature-specific store only has to
 * describe how to (a) decide whether feedback can currently be submitted
 * and (b) build the typed `FeedbackCreateRequest` for its feature.
 *
 * Subclasses are constructed with a context provider closure rather than
 * inheriting from a route store, so the same pattern works for any UI that
 * needs a feedback affordance.
 */
export abstract class FeedbackStoreBase extends BaseStore {
  @observable private $submissionState: FeedbackSubmissionState = 'idle'
  @observable
  private $resultStatus: FeedbackDomain.FeedbackResponseStatus | null = null

  constructor(rootStore: RootStore) {
    super(rootStore, null)
    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Submit feedback for the active context.
   */
  async submit(feedback: FeedbackInput): Promise<void> {
    const request = this._buildRequest(feedback)

    if (!request) {
      this.logger.error(
        `${this.constructor.name}: feedback submission missing required context`
      )

      this._setResultStatus(null)
      this._setSubmissionState('error')
      return
    }

    this._setResultStatus(null)
    this._setSubmissionState('submitting')

    try {
      const response =
        await this.environment.feedbackRestService.submitFeedback(request)

      this._setResultStatus(response.status)
      this._setSubmissionState('success')
    } catch (error) {
      this.logger.error(
        `${this.constructor.name}: failed to submit feedback`,
        error
      )

      this._setResultStatus(null)
      this._setSubmissionState('error')
    }
  }

  /**
   * Clears the current submission result so the UI returns to the idle
   * prompt. Call from the design-system `onDismissResult` handler.
   */
  dismiss(): void {
    this._setResultStatus(null)
    this._setSubmissionState('idle')
  }

  /**
   * Hard reset, intended for use when the underlying context (e.g. the
   * active record) changes and any stale result should be discarded.
   */
  reset(): void {
    this.dismiss()
  }

  /**
   * Computed Properties
   */

  /**
   * Whether the underlying context currently supports submitting feedback.
   * The UI should hide / disable the affordance when this is `false`.
   */
  abstract get isAvailable(): boolean

  /**
   * Gets the current submission lifecycle state
   */
  @computed
  get submissionState(): FeedbackSubmissionState {
    return this.$submissionState
  }

  /**
   * Localized success copy mapped from the server's status enum, or `null`
   * when no successful submission is currently being acknowledged. The
   * design-system `FeedbackMechanism` falls back to its built-in default
   * when this is `null` / `undefined`.
   */
  @computed
  get successMessage(): string | null {
    const status = this.$resultStatus
    if (!status) {
      return null
    }

    return this.t(RESULT_TRANSLATION_KEY_BY_STATUS[status])
  }

  /**
   * Private Methods
   */

  /**
   * Build the request payload for the active feedback context.
   *
   * Returning `null` indicates the context is not ready (e.g. required
   * source content is still loading) and the submission should short-circuit
   * to `error` without hitting the network.
   */
  protected abstract _buildRequest(
    feedback: FeedbackInput
  ): FeedbackDomain.FeedbackCreateRequest | null

  /**
   * Sets the submission lifecycle state
   */
  @action
  private _setSubmissionState(state: FeedbackSubmissionState): void {
    this.$submissionState = state
  }

  /**
   * Sets the last server response status
   */
  @action
  private _setResultStatus(
    status: FeedbackDomain.FeedbackResponseStatus | null
  ): void {
    this.$resultStatus = status
  }
}
