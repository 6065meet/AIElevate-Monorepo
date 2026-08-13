import { action, computed, makeObservable, observable } from 'mobx'
import { isDefined } from '@/library-common-resources/utils/predicates'
import { BaseStore } from '@/src/stores/BaseStore'
import type { RootStore } from '@/src/stores/RootStore'
import {
  safeGetLocalStorageItem,
  safeSetLocalStorageItem
} from '../libs/helpers/localStorage'
export const STORAGE_KEY = 'claimDetails_state'

type ClaimId = string

interface ServiceFeedbackState {
  thumbsUp: boolean
  thumbsDown: boolean
  feedbackText: string
  showFeedbackInput: boolean
  showSuccessMessage: boolean
  submitted: boolean
  orgID: string
}

interface ClaimState {
  showDeniedServicesOnly: boolean
  expandedAccordions: string[]
  serviceFeedback: { [serviceId: string]: ServiceFeedbackState }
}

interface ClaimDetailsPersistedState {
  [claimId: ClaimId]: ClaimState
}

/**
 * Store for managing claim details state including accordions, filters, and service feedback
 */
export class ClaimDetailsStore extends BaseStore {
  @observable private $currentClaimId: ClaimId | null = null
  @observable private $claimStates: Map<ClaimId, ClaimState> = new Map()

  private _feedbackTimeouts: { [serviceId: string]: NodeJS.Timeout } = {}

  constructor(rootStore: RootStore) {
    super(rootStore, null)

    this._loadStateFromLocalStorage()
    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Expands all accordions for the given service IDs
   */
  expandAllAccordions(serviceIds: string[]): void {
    this.setExpandedAccordions(serviceIds)
  }

  /**
   * Collapses all accordions
   */
  collapseAllAccordions(): void {
    this.setExpandedAccordions([])
  }

  /**
   * Checks if an accordion is expanded
   */
  isAccordionExpanded(serviceId: string): boolean {
    return this.expandedAccordions.includes(serviceId)
  }

  /**
   * Gets service feedback for a given service ID
   */
  getServiceFeedback(serviceId: string): ServiceFeedbackState {
    if (!this.$currentClaimId) {
      return this._getDefaultServiceFeedbackState()
    }

    const state = this.$claimStates.get(this.$currentClaimId)
    return (
      state?.serviceFeedback[serviceId] ||
      this._getDefaultServiceFeedbackState()
    )
  }

  /**
   * Cleanup method to clear all pending timeouts
   */
  cleanup(): void {
    this._clearAllTimeouts()
  }

  /**
   * Computed Properties
   */

  /**
   * Gets the current claim state
   */
  @computed
  get currentClaimState(): ClaimState {
    if (!this.$currentClaimId) {
      return this._getDefaultState()
    }
    return (
      this.$claimStates.get(this.$currentClaimId) || this._getDefaultState()
    )
  }

  /**
   * Gets whether to show denied services only
   */
  @computed
  get showDeniedServicesOnly(): boolean {
    return this.currentClaimState.showDeniedServicesOnly
  }

  /**
   * Gets the expanded accordions
   */
  @computed
  get expandedAccordions(): string[] {
    return this.currentClaimState.expandedAccordions
  }

  /**
   * Actions
   */

  /**
   * Sets the current claim ID
   */
  @action
  setCurrentClaimId(claimId: string | null): void {
    this.$currentClaimId = claimId
  }

  /**
   * Sets whether to show denied services only
   */
  @action
  setShowDeniedServicesOnly(value: boolean): void {
    if (!this.$currentClaimId) return

    this._ensureStateExists(this.$currentClaimId)
    const state = this.$claimStates.get(this.$currentClaimId)

    if (state) {
      state.showDeniedServicesOnly = value
      this._persistStateInLocalStorage()
    }
  }

  /**
   * Sets the expanded accordions
   */
  @action
  setExpandedAccordions(accordions: string[]): void {
    if (!this.$currentClaimId) return

    this._ensureStateExists(this.$currentClaimId)
    const state = this.$claimStates.get(this.$currentClaimId)

    if (state) {
      state.expandedAccordions = [...accordions]
      this._persistStateInLocalStorage()
    }
  }

  /**
   * Toggles an accordion's expanded state
   */
  @action
  toggleAccordion(serviceId: string): void {
    if (!this.$currentClaimId) return

    this._ensureStateExists(this.$currentClaimId)
    const state = this.$claimStates.get(this.$currentClaimId)

    if (!state) return

    const isExpanded = state.expandedAccordions.includes(serviceId)

    if (isExpanded) {
      state.expandedAccordions = state.expandedAccordions.filter(
        id => id !== serviceId
      )
    } else {
      state.expandedAccordions = [...state.expandedAccordions, serviceId]
    }

    this._persistStateInLocalStorage()
  }

  /**
   * Resets all claim states
   */
  @action
  reset(): void {
    this.$currentClaimId = null
    this.$claimStates.clear()
    this._clearAllTimeouts()
    this._persistStateInLocalStorage()
  }

  /**
   * Resets a specific claim
   */
  @action
  resetClaim(claimId: string): void {
    this.$claimStates.delete(claimId)
    this._clearTimeoutsForClaim(claimId)
    this._persistStateInLocalStorage()
  }

  /**
   * Sets thumbs up feedback for a service
   */
  @action
  setServiceThumbsUp(serviceId: string, orgID: string): void {
    if (!this.$currentClaimId) return

    this._ensureStateExists(this.$currentClaimId)
    const state = this.$claimStates.get(this.$currentClaimId)

    if (state) {
      if (!state.serviceFeedback[serviceId]) {
        state.serviceFeedback[serviceId] =
          this._getDefaultServiceFeedbackState()
      }

      const feedback = state.serviceFeedback[serviceId]
      feedback.orgID = orgID

      // Toggle thumbs up - if already selected, deselect it
      if (feedback.thumbsUp) {
        feedback.thumbsUp = false
        feedback.showSuccessMessage = false // Hide success message when deselecting
        feedback.submitted = false // Reset submitted state when deselecting
      } else {
        feedback.thumbsUp = true
        feedback.thumbsDown = false
        feedback.showFeedbackInput = false
        feedback.showSuccessMessage = false // Hide success message when selecting new feedback
        feedback.submitted = true // Mark as submitted for thumbs up
      }

      this._persistStateInLocalStorage()
    }
  }

  /**
   * Sets thumbs down feedback for a service
   */
  @action
  setServiceThumbsDown(serviceId: string, orgID: string): void {
    if (!this.$currentClaimId) return

    this._ensureStateExists(this.$currentClaimId)
    const state = this.$claimStates.get(this.$currentClaimId)

    if (state) {
      if (!state.serviceFeedback[serviceId]) {
        state.serviceFeedback[serviceId] =
          this._getDefaultServiceFeedbackState()
      }

      const feedback = state.serviceFeedback[serviceId]
      feedback.orgID = orgID

      // Toggle thumbs down - if already selected, deselect it
      if (feedback.thumbsDown) {
        feedback.thumbsDown = false
        feedback.showFeedbackInput = false
        feedback.showSuccessMessage = false // Hide success message when deselecting
        feedback.submitted = false // Reset submitted state when deselecting
        this._persistStateInLocalStorage() // Persist when deselecting (to remove from storage)
      } else {
        feedback.thumbsUp = false
        feedback.thumbsDown = true
        feedback.showFeedbackInput = true
        feedback.showSuccessMessage = false // Hide success message when selecting new feedback
        feedback.submitted = false // Don't mark as submitted until feedback is actually sent
        // Don't persist immediately when selecting thumbs down - only persist when feedback is sent
      }
    }
  }

  /**
   * Sets feedback text for a service
   */
  @action
  setServiceFeedbackText(serviceId: string, text: string): void {
    if (!this.$currentClaimId) return

    this._ensureStateExists(this.$currentClaimId)
    const state = this.$claimStates.get(this.$currentClaimId)

    if (state) {
      if (!state.serviceFeedback[serviceId]) {
        state.serviceFeedback[serviceId] =
          this._getDefaultServiceFeedbackState()
      }

      state.serviceFeedback[serviceId].feedbackText = text
      // Don't persist immediately when typing - only persist when feedback is sent
      // This prevents uncommitted thumbs down + text from being saved to localStorage
    }
  }

  /**
   * Sends service feedback
   */
  @action
  async sendServiceFeedback(serviceId: string): Promise<void> {
    if (!this.$currentClaimId) return

    this._ensureStateExists(this.$currentClaimId)
    const state = this.$claimStates.get(this.$currentClaimId)

    if (state?.serviceFeedback?.[serviceId]) {
      state.serviceFeedback[serviceId].showFeedbackInput = false
      state.serviceFeedback[serviceId].showSuccessMessage = true
      state.serviceFeedback[serviceId].submitted = true
      this._persistStateInLocalStorage()

      await this.rootStore.environment.claimsRestService.saveFeedback({
        claimId: this.$currentClaimId,
        orgID: state.serviceFeedback[serviceId].orgID,
        serviceId,
        feedbackType: state.serviceFeedback[serviceId].thumbsUp ? 'up' : 'down',
        comment: state.serviceFeedback[serviceId].feedbackText
      })

      // Clear any previous timeout for this serviceId
      if (this._feedbackTimeouts[serviceId]) {
        clearTimeout(this._feedbackTimeouts[serviceId])
      }

      // Auto-hide success message after 5 seconds
      this._feedbackTimeouts[serviceId] = setTimeout(() => {
        this.hideServiceFeedbackSuccess(serviceId)
        delete this._feedbackTimeouts[serviceId] // Clean up the timeout reference
      }, 5000)
    }
  }

  /**
   * Hides service feedback success message
   */
  @action
  hideServiceFeedbackSuccess(serviceId: string): void {
    if (!this.$currentClaimId) return

    // Clear any pending timeout for this serviceId
    if (this._feedbackTimeouts[serviceId]) {
      clearTimeout(this._feedbackTimeouts[serviceId])
      delete this._feedbackTimeouts[serviceId]
    }

    const state = this.$claimStates.get(this.$currentClaimId)

    if (state?.serviceFeedback?.[serviceId]) {
      state.serviceFeedback[serviceId].showSuccessMessage = false
      this._persistStateInLocalStorage()
    }
  }

  /**
   * Hides service feedback input and resets feedback state
   */
  @action
  hideServiceFeedbackInput(serviceId: string): void {
    if (!this.$currentClaimId) return

    const state = this.$claimStates.get(this.$currentClaimId)

    if (state?.serviceFeedback?.[serviceId]) {
      const feedback = state.serviceFeedback[serviceId]

      // Hide the feedback input
      feedback.showFeedbackInput = false

      // If thumbs down was selected but not submitted, reset it
      if (feedback.thumbsDown && !feedback.submitted) {
        feedback.thumbsDown = false
        feedback.feedbackText = ''
      }

      this._persistStateInLocalStorage()
    }
  }

  /**
   * Private Methods
   */

  /**
   * Gets default claim state
   */
  private _getDefaultState(): ClaimState {
    return {
      showDeniedServicesOnly: false,
      expandedAccordions: [],
      serviceFeedback: {}
    }
  }

  /**
   * Gets default service feedback state
   */
  private _getDefaultServiceFeedbackState(): ServiceFeedbackState {
    return {
      thumbsUp: false,
      thumbsDown: false,
      feedbackText: '',
      showFeedbackInput: false,
      showSuccessMessage: false,
      submitted: false,
      orgID: ''
    }
  }

  /**
   * Ensures state exists for a claim ID
   */
  private _ensureStateExists(claimId: string): void {
    if (!this.$claimStates.has(claimId)) {
      this.$claimStates.set(claimId, this._getDefaultState())
    }
  }

  /**
   * Loads state from localStorage
   */
  private _loadStateFromLocalStorage(): void {
    const stored = safeGetLocalStorageItem<ClaimDetailsPersistedState>(
      this.rootStore.environment.localStorage,
      STORAGE_KEY,
      {
        parseJson: true
      }
    )

    if (isDefined(stored) && typeof stored === 'object') {
      Object.entries(stored).forEach(([claimId, claimState]) => {
        // Apply the same filtering logic when loading from localStorage
        const filteredServiceFeedback: {
          [serviceId: string]: ServiceFeedbackState
        } = {}

        Object.entries(claimState.serviceFeedback || {}).forEach(
          ([serviceId, feedback]) => {
            // Defensively filter thumbs down - only restore if it has meaningful feedback text
            // This handles cases where localStorage might have been corrupted or old data exists
            const shouldRestoreThumbsDown =
              Boolean(feedback.thumbsDown) &&
              Boolean(
                feedback.feedbackText && feedback.feedbackText.trim().length > 0
              )

            // Handle backward compatibility for data that doesn't have the submitted field
            const wasSubmitted =
              feedback.submitted !== undefined
                ? Boolean(feedback.submitted)
                : shouldRestoreThumbsDown || Boolean(feedback.thumbsUp) // Infer submission from existing data

            filteredServiceFeedback[serviceId] = {
              thumbsUp: Boolean(feedback.thumbsUp),
              thumbsDown: shouldRestoreThumbsDown,
              feedbackText: feedback.feedbackText || '',
              showFeedbackInput: false, // Never restore transient UI states
              showSuccessMessage: false, // Never restore transient UI states
              submitted: wasSubmitted,
              orgID: feedback.orgID || ''
            }
          }
        )

        this.$claimStates.set(claimId, {
          showDeniedServicesOnly: claimState.showDeniedServicesOnly ?? false,
          expandedAccordions: claimState.expandedAccordions ?? [],
          serviceFeedback: filteredServiceFeedback
        })
      })
    }
  }

  /**
   * Persists state to localStorage
   */
  private _persistStateInLocalStorage(): void {
    const state: ClaimDetailsPersistedState = {}

    this.$claimStates.forEach((claimState, claimId) => {
      // Create a copy of serviceFeedback without transient UI states
      const persistedServiceFeedback: {
        [serviceId: string]: ServiceFeedbackState
      } = {}

      Object.entries(claimState.serviceFeedback).forEach(
        ([serviceId, feedback]) => {
          // Only persist thumbs down if feedback was actually submitted with non-empty text
          // Check if feedback was sent AND has meaningful feedback text
          const shouldPersistThumbsDown =
            feedback.thumbsDown &&
            feedback.submitted &&
            feedback.feedbackText.trim().length > 0

          persistedServiceFeedback[serviceId] = {
            ...feedback,
            thumbsDown: shouldPersistThumbsDown, // Only persist thumbs down if feedback was submitted with text
            showFeedbackInput: false, // Don't persist feedback input state
            showSuccessMessage: false // Don't persist success messages
          }
        }
      )

      state[claimId] = {
        showDeniedServicesOnly: claimState.showDeniedServicesOnly,
        expandedAccordions: [...claimState.expandedAccordions],
        serviceFeedback: persistedServiceFeedback
      }
    })

    safeSetLocalStorageItem(
      this.rootStore.environment.localStorage,
      STORAGE_KEY,
      state
    )
  }

  /**
   * Clears all timeouts
   */
  private _clearAllTimeouts(): void {
    Object.values(this._feedbackTimeouts).forEach(timeout => {
      clearTimeout(timeout)
    })
    this._feedbackTimeouts = {}
  }

  /**
   * Clears timeouts for a specific claim
   */
  private _clearTimeoutsForClaim(claimId: string): void {
    // Since we don't store claim association with timeouts,
    // we clear all timeouts when a claim is reset for safety
    this._clearAllTimeouts()
  }

  /**
   * Static Methods
   */
}
