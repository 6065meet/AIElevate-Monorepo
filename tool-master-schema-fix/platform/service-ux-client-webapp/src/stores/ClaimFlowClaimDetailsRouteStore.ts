import { action, computed, makeObservable, observable } from 'mobx'
import { NOT_FOUND_REASON } from '@/library-common-resources/errors/exceptions'
import type { ClaimsV2Domain } from '@/library-common-resources/validators/domains/ClaimsV2'
import { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import { isServicePaid } from '@/library-common-resources/validators/domains/Common/entities/serviceStatus'
import {
  encounterDetailsLinkOptions,
  serviceDetailsLinkOptions
} from '@/src/components/routes/ClaimFlowRouteV2/claimFlowV2RouteLinks'
import { ClaimEntity, type ServiceStatus } from '@/src/entities/ClaimEntity'
import { ClaimFlowV2ServiceEntity } from '@/src/entities/ClaimFlowV2ServiceEntity'
import { ContractEntity } from '@/src/entities/ContractEntity'
import { resolveDaysUntilDueFromAppealDeadline } from '@/src/libs/helpers/appealDeadline'
import { dateFormatter, isoStringToDateOrNull } from '@/src/libs/helpers/dates'
import { getNotFoundReason } from '@/src/libs/helpers/isNotFoundError'
import type { TranslationKeysWithoutInterpolations } from '@/src/libs/i18n/types'
import { BaseStore } from '@/src/stores/BaseStore'
import { v2ListOrganizationIds } from '@/src/stores/ClaimFlowV2/v2GridOrganizationScope'
import { LoaderStore } from '@/src/stores/LoaderStore'
import type { RootStore } from '@/src/stores/RootStore'
import {
  getTruePayContractStandardChargesLocation,
  type TruePayContractStandardChargesLocation
} from '@/src/utils/truePayNavigation'

export type ClaimFlowClaimDetailsTabId = 'details' | 'services' | 'files'

export type ClaimDetailActionPath =
  | 'appeal_admin'
  | 'corrected_claim'
  | 'unclear'

export type ClaimDetailActionTone = 'positive' | 'neutral'

export type ClaimDetailRecommendedAction = {
  id: string
  serviceId: string
  title: string
  description: string
  actionPath: ClaimDetailActionPath
  tone: ClaimDetailActionTone
}

export type ClaimFlowClaimDetailsServiceCardStatus = ServiceStatus

export type ClaimFlowClaimDetailsServiceCardAmountTone =
  | 'error'
  | 'success'
  | 'yellow'

export type ClaimFlowClaimDetailsServiceCardDenialCodeItem = {
  id: string
  /** Bare denial code; DenialCodes derives the tag colour and label from it. */
  code: string
}

export type ClaimFlowClaimDetailsServiceCardItem = {
  id: string
  serviceId: string
  title: string
  description: string
  status: ClaimFlowClaimDetailsServiceCardStatus
  statusLabel: string
  amount: number
  amountLabel: string
  amountTone: ClaimFlowClaimDetailsServiceCardAmountTone
  tone: 'negative' | 'positive' | 'neutral'
  denialCodeItems: ClaimFlowClaimDetailsServiceCardDenialCodeItem[]
}

export type ClaimFlowClaimDetailsStatus = ClaimsV2Domain.ClaimsV2AppealStatus

const CLAIM_FLOW_CLAIM_DETAILS_TAB_ROUTES: Record<
  ClaimFlowClaimDetailsTabId,
  string
> = {
  details: '/claim-flow/2/claims/$claimId/details',
  services: '/claim-flow/2/claims/$claimId/services',
  files: '/claim-flow/2/claims/$claimId/files'
}

const SERVICES_TAB_STATUS_TRANS_BASE =
  'routes.claimFlow.2.claimDetails.tabs.services.status' as const

/**
 * Per-status presentation for the Services-tab cards: the status tag label,
 * the description fallback used when a service carries no denial-code
 * description (paid cards always use it), and the amount-pill/card tones.
 * A single compiler-checked table so adding a status is one edit.
 */
const SERVICES_TAB_CARD_STATUS_PRESENTATION: Record<
  ClaimFlowClaimDetailsServiceCardStatus,
  {
    statusLabelKey: TranslationKeysWithoutInterpolations
    descriptionFallbackKey: TranslationKeysWithoutInterpolations
    amountTone: ClaimFlowClaimDetailsServiceCardAmountTone
    tone: ClaimFlowClaimDetailsServiceCardItem['tone']
  }
> = {
  denied: {
    statusLabelKey: `${SERVICES_TAB_STATUS_TRANS_BASE}.denied`,
    descriptionFallbackKey: `${SERVICES_TAB_STATUS_TRANS_BASE}.deniedDescription`,
    amountTone: 'error',
    tone: 'negative'
  },
  paid: {
    statusLabelKey: `${SERVICES_TAB_STATUS_TRANS_BASE}.approved`,
    descriptionFallbackKey: `${SERVICES_TAB_STATUS_TRANS_BASE}.paidDescription`,
    amountTone: 'success',
    tone: 'positive'
  },
  adjusted: {
    statusLabelKey: `${SERVICES_TAB_STATUS_TRANS_BASE}.adjusted`,
    descriptionFallbackKey: `${SERVICES_TAB_STATUS_TRANS_BASE}.adjustedDescription`,
    amountTone: 'yellow',
    tone: 'neutral'
  }
}

/**
 * Store for Claim Flow v2 claim details route data and navigation state.
 */
export class ClaimFlowClaimDetailsRouteStore extends BaseStore {
  @observable private $claimId: string | null = null
  @observable private $claim: ClaimEntity | null = null
  @observable private $contractName: string | null = null
  @observable private $showDeniedServicesOnly = false
  @observable private $loadErrorReason: string | null = null
  // Service entities for the active claim, in claim-document order, fetched
  // from the claim-scoped `/beta/claims/{id}/services` sub-resource. This is
  // the Services tab's single source of truth (same list-item shape and
  // ingest-computed denial rules as the dedicated services grid), replacing the
  // former mix of `claim.services` for card content plus a separate
  // business-id-filtered services-list fetch for denial-code badges. Held as an
  // array (not an id-keyed map): nothing looks entities up by id, and service
  // business ids are not guaranteed unique, so a map would silently collapse
  // duplicate lines.
  @observable private $services: ReadonlyArray<ClaimFlowV2ServiceEntity> = []

  public readonly loader = new LoaderStore(this.rootStore)
  public readonly contractNameLoader = new LoaderStore(this.rootStore)
  public readonly servicesLoader = new LoaderStore(this.rootStore)

  private _loadRequestId = 0
  // Org-picker scope applied to the last load. A change must bypass the dedup
  // guard so the claim re-evaluates against the new scope when the global org
  // picker changes, even though the claimId is unchanged.
  private _loadedOrganizationScopeKey: string | null = null

  /**
   * Constructor
   */
  constructor(rootStore: RootStore) {
    super(rootStore, null)
    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Loads claim details for the active claim ID.
   */
  async loadClaimDetails(claimId: string): Promise<void> {
    if (!claimId) {
      this.clearState()
      return
    }

    const organizationScopeKey = this._currentOrganizationScopeKey()

    if (
      this.$claimId === claimId &&
      this._loadedOrganizationScopeKey === organizationScopeKey &&
      (this.$claim !== null || this.loader.isLoading) &&
      !this.loader.isError &&
      !this.servicesLoader.isError
    ) {
      return
    }

    const loadRequestId = this._nextLoadRequestId()
    this._loadedOrganizationScopeKey = organizationScopeKey
    const hasClaimChanged = this.$claimId !== claimId

    this._setClaimId(claimId)

    if (hasClaimChanged) {
      this._setShowDeniedServicesOnly(false)
    }

    this._setClaim(null)
    this._setContractName(null)
    this._setServices([])
    this._setLoadErrorReason(null)
    this.loader.setIsLoading(true)
    this.contractNameLoader.reset()
    this.servicesLoader.reset()

    // Fetch the claim's services in parallel with the claim itself: the
    // claim-scoped sub-resource is addressed by the same route document id, so
    // it needs nothing from the claim response (unlike the contract name below,
    // which waits for the claim's contract id). Non-blocking for the main
    // content; the Services tab composes `servicesLoader` on its own.
    this._loadClaimServices(claimId, loadRequestId)

    try {
      const claim = await this._loadClaim(claimId, loadRequestId)

      if (!claim || !this._isActiveLoadRequest(claimId, loadRequestId)) {
        return
      }

      // Resolve the contract's display name in parallel (non-blocking for the
      // main content) so the details tab renders immediately. Contract name
      // gates the contract link skeleton.
      this._loadContractName(claimId, loadRequestId)
    } finally {
      if (this._isActiveLoadRequest(claimId, loadRequestId)) {
        this.loader.setIsLoading(false)
      }
    }
  }

  /**
   * Handles back navigation from claim details.
   * Navigates to the parent encounter when the encounter ID is known; falls
   * back to the claims list when the claim hasn't loaded yet.
   */
  navigateBack(): void {
    const encounterId = this.encounterId

    if (encounterId) {
      this.ui.navigate(
        encounterDetailsLinkOptions({
          encounterId,
          organizationId: this.organizationId
        })
      )
      return
    }

    this.ui.navigate({ to: '/claim-flow/2/claims' })
  }

  /**
   * Navigates to a claim details tab for the current claim.
   */
  navigateToTab(tab: ClaimFlowClaimDetailsTabId): void {
    if (!this.$claimId) return

    this.ui.navigate({
      to: CLAIM_FLOW_CLAIM_DETAILS_TAB_ROUTES[tab],
      params: { claimId: this.$claimId }
    })
  }

  /**
   * Navigates to a service details route.
   */
  navigateToService(serviceId: string): void {
    if (!serviceId) return

    // Carry the claim's org so the service line (a business id that can span
    // orgs) resolves directly instead of landing on the disambiguation screen,
    // plus the claimId so the server can fall back to resolving the service
    // within this claim's scope.
    this.ui.navigate(
      serviceDetailsLinkOptions({
        serviceId,
        organizationId: this.organizationId,
        claimId: this.$claimId ?? undefined
      })
    )
  }

  /**
   * Computed Properties
   */

  /**
   * Gets the current claim entity.
   */
  @computed
  get claim(): ClaimEntity | null {
    return this.$claim
  }

  /**
   * Owning organization display name. The claim is loaded by its unique elastic
   * id, which carries `organization_id`; the name is resolved client-side from
   * the global organizations store (the same data backing the org picker). This
   * keeps the detail page on a single unique-id claim request — no second,
   * separately-scoped claims-list lookup that could surface a same-business-id
   * claim from another org and show the wrong organization.
   */
  @computed
  get organizationName(): string | null {
    const orgId = this.$claim?.orgId
    if (!orgId) {
      return null
    }

    const name = this.rootStore.stores.organizationsStore.organizationById
      .get(orgId)
      ?.name?.trim()

    return name ? name : null
  }

  /**
   * Owning organization id of the claim. Used to scope outgoing links to the
   * claim's services/encounter (whose business ids can span orgs) so they
   * resolve directly instead of disambiguating, and to resolve the org display
   * name.
   */
  @computed
  get organizationId(): string | undefined {
    return this.$claim?.orgId
  }

  /**
   * Whether the not-found state should attribute the miss to organization scope.
   * Prefers the server's deterministic 404 `reason` (`organization_scope`); falls
   * back to the heuristic "a narrowed org selection is active" when no reason was
   * provided (e.g. a non-404 failure).
   */
  @computed
  get shouldShowOrgScopeNotFoundHint(): boolean {
    if (this.$loadErrorReason === NOT_FOUND_REASON.organizationScope) {
      return true
    }
    return (v2ListOrganizationIds(this.rootStore)?.length ?? 0) > 0
  }

  /**
   * Appeal deadline for the loaded claim as a Date, or null when none is set.
   */
  @computed
  get appealDeadline(): Date | null {
    return this.$claim?.appealDeadline ?? null
  }

  /**
   * Gets the active claim ID currently loaded by this store.
   */
  @computed
  get activeClaimId(): string | null {
    return this.$claimId
  }

  /**
   * Gets the service lines embedded on the current claim entity. Powers the
   * details-tab summaries that need fields the claim-scoped services
   * sub-resource does not carry (recommendation, coverage, raw adjustments).
   * The Services tab itself renders from `servicesTabServices` instead.
   */
  @computed
  get services(): ClaimEntity['services'] {
    return this.$claim?.services ?? []
  }

  /**
   * Service entities for the active claim, fetched from the claim-scoped
   * `/beta/claims/{id}/services` sub-resource in claim-document order.
   */
  @computed
  get servicesTabServices(): ReadonlyArray<ClaimFlowV2ServiceEntity> {
    return this.$services
  }

  /**
   * Returns whether the Services tab should show denied services only.
   */
  @computed
  get showDeniedServicesOnly(): boolean {
    return this.$showDeniedServicesOnly
  }

  /**
   * Gets all services that should be visible in the Services tab.
   * When the toggle is on, returns only service lines whose `denialCodeItems`
   * is non-empty — this covers both denied and adjusted services (paid
   * services carry `[]` from ingest) and stays consistent with the badges the
   * tab actually renders.
   */
  @computed
  get servicesTabVisibleServices(): ReadonlyArray<ClaimFlowV2ServiceEntity> {
    if (!this.$showDeniedServicesOnly) {
      return this.servicesTabServices
    }

    return this.servicesTabServices.filter(
      service => service.denialCodeItems.length > 0
    )
  }

  /**
   * Gets total service count for the active claim.
   */
  @computed
  get servicesTabTotalCount(): number {
    return this.$services.length
  }

  /**
   * Gets visible service count after Services-tab filtering is applied.
   */
  @computed
  get servicesTabVisibleCount(): number {
    return this.servicesTabVisibleServices.length
  }

  /**
   * User-facing service count label for the Services tab header.
   */
  @computed
  get servicesTabVisibleCountLabel(): string {
    const count = this.servicesTabVisibleCount
    const key =
      count === 1
        ? 'routes.claimFlow.2.claimDetails.tabs.services.count_one'
        : 'routes.claimFlow.2.claimDetails.tabs.services.count_other'

    return this.t(key, { count })
  }

  /**
   * User-facing label for the denial-codes toggle in the Services tab.
   */
  @computed
  get servicesTabDeniedOnlyToggleLabel(): string {
    return this.t(
      'routes.claimFlow.2.claimDetails.tabs.services.viewServicesWithDenialCodes'
    )
  }

  /**
   * Empty-state message shown when no services are visible.
   */
  @computed
  get servicesTabEmptyStateLabel(): string {
    if (this.$showDeniedServicesOnly) {
      return this.t(
        'routes.claimFlow.2.claimDetails.tabs.services.emptyStateDenialCodesOnly'
      )
    }

    return this.t('routes.claimFlow.2.claimDetails.tabs.services.emptyState')
  }

  /**
   * Service card view-models for the Services tab ActionCard list.
   */
  @computed
  get servicesTabCardItems(): ClaimFlowClaimDetailsServiceCardItem[] {
    return this.servicesTabVisibleServices.map(service =>
      this._buildServicesTabCardItem(service)
    )
  }

  /**
   * Gets date of service for the details tab, preferring the first service start date.
   */
  @computed
  get detailsTabDateOfService(): string | null {
    if (!this.$claim) {
      return null
    }

    const serviceDate = this.$claim.services.find(
      service => service.dates?.start
    )?.dates?.start

    if (serviceDate) {
      return dateFormatter(serviceDate).display()
    }

    if (this.$claim.encounter.checkin) {
      return dateFormatter(this.$claim.encounter.checkin).display()
    }

    return null
  }

  /**
   * Gets contract policy/plan ID for the details tab from the first service with a value.
   */
  @computed
  get detailsTabContractPolicyPlanId(): string | null {
    if (!this.$claim) {
      return null
    }

    const policyPlanId = this.$claim.services.find(
      service =>
        typeof service.coverage?.policy_plan_id === 'string' &&
        service.coverage.policy_plan_id.trim().length > 0
    )?.coverage?.policy_plan_id

    if (!policyPlanId) {
      return null
    }

    return policyPlanId
  }

  /**
   * Gets the contract ID for the details tab from the loaded claim.
   *
   * Sourced from the claim document's pre-computed `contract_id` (via
   * `ClaimEntity.contractId`). Returns null when the claim has no associated
   * contract so the UI can render the empty state.
   */
  @computed
  get detailsTabContractId(): string | null {
    return this.$claim?.contractId ?? null
  }

  /**
   * Gets the distinct procedure codes across the claim's services, used to
   * filter the True Pay standard charges page linked from "Allowed Amount".
   */
  @computed
  get detailsTabProcedureCodes(): string[] {
    return [
      ...new Set(
        this.services
          .map(service => service.procedure?.value?.trim())
          .filter((code): code is string => !!code)
      )
    ]
  }

  /**
   * Gets the location for the "Contract" and "Allowed Amount" links to the
   * True Pay standard charges page, scoped to the claim's contract and
   * procedure codes. Both links share this location so navigating from either
   * one filters the destination grid consistently. Returns null when there is
   * no contract to link to, so the UI can hide the action.
   */
  @computed
  get contractStandardChargesLocation(): TruePayContractStandardChargesLocation {
    return getTruePayContractStandardChargesLocation({
      contractId: this.detailsTabContractId,
      codes: this.detailsTabProcedureCodes
    })
  }

  /**
   * Gets the resolved human-readable contract name for the details tab.
   *
   * Loaded on demand from the contracts endpoint (see `_loadContractName`) so
   * the name does not have to be denormalized onto the claims schema. Returns
   * null until the name resolves, when the claim has no associated contract, or
   * when the name request fails (the UI falls back to the contract ID).
   */
  @computed
  get detailsTabContractName(): string | null {
    return this.$contractName
  }

  /**
   * Returns true while the details-tab contract name is loading.
   */
  @computed
  get isContractNameLoading(): boolean {
    return this.contractNameLoader.isLoading
  }

  /**
   * Denial code items for the details tab, sourced from the entity getter that
   * filters paid services before aggregating. Paid services carry no actionable
   * denial information, so their codes must not appear on the details tab even
   * when they technically have adjustment records.
   */
  @computed
  get detailsTabDenialCodeItems(): CommonDomain.DenialCodeItem[] {
    return this.$claim?.denialCodeItems ?? []
  }

  /**
   * Gets encounter ID from the current claim entity.
   */
  @computed
  get encounterId(): string | undefined {
    return this.$claim?.encounter.id
  }

  /**
   * Gets a display-friendly claim identifier.
   */
  @computed
  get claimDisplayId(): string {
    return this.$claim?.id ?? this.t('common.loading')
  }

  @computed
  get breadcrumbDisplayId(): string | undefined {
    return this.$claim?.id ?? this.$claimId ?? undefined
  }

  /**
   * Gets the utility-bar title for the current claim.
   */
  @computed
  get claimTitle(): string {
    return `${this.t('common.labels.claim')} ${this.claimDisplayId}`
  }

  /**
   * Gets the rounded recommendation confidence score.
   */
  @computed
  get claimConfidenceScore(): number {
    if (!this.$claim) return 0

    return Math.max(0, Math.min(this.$claim.confidenceScore, 100))
  }

  /**
   * Returns true when the active claim contains denied services.
   */
  @computed
  get isClaimDenied(): boolean {
    return (this.$claim?.deniedServicesCount ?? 0) > 0
  }

  /**
   * Returns true when the total paid amount matches the total billed amount,
   * regardless of whether any individual service lines were denied.
   */
  @computed
  get isClaimFullyPaid(): boolean {
    if (!this.$claim) {
      return false
    }

    const billedAmount = this.$claim.billedAmount ?? 0
    const paidAmount = this.$claim.paidAmount ?? 0

    return billedAmount > 0 && paidAmount === billedAmount
  }

  /**
   * Denial reasoning text shown in the claim details summary card.
   * Returns null when no denial reasoning is available, signalling the
   * component to render an empty state instead. A claim that has been paid
   * in full always takes priority and renders the paid empty state.
   */
  @computed
  get denialReasoning(): string | null {
    if (!this.$claim) {
      return null
    }

    if (this.isClaimFullyPaid) {
      return null
    }

    const recommendationRationale = this.$claim.recommendationRationale.trim()
    if (recommendationRationale) {
      return recommendationRationale
    }

    const recommendationSummary = this.$claim.recommendationSummary.trim()
    if (recommendationSummary) {
      return recommendationSummary
    }

    const recommendationInstructions =
      this.$claim.recommendationInstructions.trim()
    if (recommendationInstructions) {
      return recommendationInstructions
    }

    if (!this.isClaimDenied) {
      return this._buildApprovedClaimReviewSummary()
    }

    const adjustmentDescriptions = this.services.flatMap(service =>
      (service.adjustments ?? [])
        .map(adjustment => adjustment.description?.trim())
        .filter((description): description is string => Boolean(description))
    )

    if (adjustmentDescriptions.length > 0) {
      return adjustmentDescriptions.join(' ')
    }

    return null
  }

  /**
   * Last adjudication update timestamp for approved fallback summary content.
   * UI is responsible for formatting this date.
   */
  @computed
  get claimReviewLastUpdatedAt(): Date | null {
    if (!this.$claim || this.isClaimDenied || this.isClaimFullyPaid) {
      return null
    }

    const hasRecommendationNarrative =
      this.$claim.recommendationRationale.trim().length > 0 ||
      this.$claim.recommendationSummary.trim().length > 0 ||
      this.$claim.recommendationInstructions.trim().length > 0

    if (hasRecommendationNarrative) {
      return null
    }

    return this._resolveLastUpdatedDate()
  }

  /**
   * Recommended remediation actions derived from actionable (non-paid) service lines.
   * Returns an empty list when the claim has been paid in full, since there
   * is nothing left to remediate. Paid individual service lines are always
   * excluded — they carry no actionable denial information.
   */
  @computed
  get recommendedActions(): ClaimDetailRecommendedAction[] {
    if (this.services.length === 0 || this.isClaimFullyPaid) {
      return []
    }

    const deniedServices = this.services.filter(
      service => (service.payment?.denied_amount ?? 0) > 0
    )

    const sourceServices =
      deniedServices.length > 0
        ? deniedServices
        : this.services.filter(service => !isServicePaid(service))

    return sourceServices
      .map(service => this._buildRecommendedAction(service))
      .filter(
        (action): action is ClaimDetailRecommendedAction => action !== null
      )
  }

  /**
   * Returns true when the claim details request has failed.
   */
  @computed
  get hasClaimLoadError(): boolean {
    return this.loader.isError
  }

  /**
   * Returns true while claim details are loading.
   */
  @computed
  get isClaimLoading(): boolean {
    return this.loader.isLoading
  }

  /**
   * Claim status for utility bar, derived from the loaded claim's normalized
   * appeal status. Defaults to created when no claim is loaded.
   */
  @computed
  get claimStatus(): ClaimFlowClaimDetailsStatus {
    return this.$claim?.appealStatus ?? 'created'
  }

  /**
   * Days remaining until appeal due date (if available).
   */
  @computed
  get claimAppealDaysUntilDue(): number | null {
    return (
      resolveDaysUntilDueFromAppealDeadline(
        this.$claim?.appealDeadline?.toISOString()
      ) ?? null
    )
  }

  /**
   * Actions
   */

  /**
   * Sets whether denied-only filtering is active in the Services tab.
   */
  @action
  setShowDeniedServicesOnly(showDeniedServicesOnly: boolean): void {
    this._setShowDeniedServicesOnly(showDeniedServicesOnly)
  }

  /**
   * Clears claim details state.
   */
  @action
  clearState(): void {
    this._nextLoadRequestId()
    this.$claimId = null
    this.$claim = null
    this.$contractName = null
    this.$services = []
    this._setShowDeniedServicesOnly(false)
    this.loader.reset()
    this.contractNameLoader.reset()
    this.servicesLoader.reset()
  }

  /**
   * Sets whether denied-only filtering is active in the Services tab.
   */
  @action
  private _setShowDeniedServicesOnly(showDeniedServicesOnly: boolean): void {
    this.$showDeniedServicesOnly = showDeniedServicesOnly
  }

  /**
   * Sets the active claim ID.
   */
  @action
  private _setClaimId(claimId: string | null): void {
    this.$claimId = claimId
  }

  /**
   * Sets the current claim entity.
   */
  @action
  private _setClaim(claim: ClaimEntity | null): void {
    this.$claim = claim
  }

  /**
   * Sets the resolved contract name.
   */
  @action
  private _setContractName(contractName: string | null): void {
    this.$contractName = contractName
  }

  @action
  private _setServices(
    services: ReadonlyArray<ClaimFlowV2ServiceEntity>
  ): void {
    this.$services = services
  }

  @action
  private _setLoadErrorReason(reason: string | null): void {
    this.$loadErrorReason = reason
  }

  /**
   * Private Methods
   */

  private _currentOrganizationScopeKey(): string {
    return (v2ListOrganizationIds(this.rootStore) ?? []).join(',')
  }

  /**
   * Starts the next load request cycle and returns its request ID.
   */
  private _nextLoadRequestId(): number {
    this._loadRequestId += 1
    return this._loadRequestId
  }

  /**
   * Returns true when a load request is still the active request for the same claim.
   */
  private _isActiveLoadRequest(
    claimId: string,
    loadRequestId: number
  ): boolean {
    return this.$claimId === claimId && this._loadRequestId === loadRequestId
  }

  /**
   * Loads claim details from the v2 claim service (/beta/claims/:id).
   */
  private async _loadClaim(
    claimId: string,
    loadRequestId: number
  ): Promise<ClaimEntity | null> {
    try {
      const response = await this.environment.claimsV2RestService.getClaim(
        { id: claimId },
        v2ListOrganizationIds(this.rootStore)
      )

      if (!this._isActiveLoadRequest(claimId, loadRequestId)) {
        return null
      }

      const claim = new ClaimEntity(response, claimId)

      this._setClaim(claim)

      return claim
    } catch (error) {
      if (!this._isActiveLoadRequest(claimId, loadRequestId)) {
        return null
      }

      const loadError =
        error instanceof Error
          ? error
          : new Error('Failed to load claim details')

      this._setClaim(null)
      this._setLoadErrorReason(getNotFoundReason(error) ?? null)
      this.loader.setError(loadError)

      return null
    }
  }

  /**
   * Loads the human-readable contract name for the active claim's contract.
   *
   * Reuses the existing contracts endpoint instead of denormalizing the name
   * onto the claims schema. Runs in parallel with the rest of the details tab
   * and is guarded by the active load request so a stale claim never overwrites
   * a newer claim's contract name. On failure the name stays null and the UI
   * falls back to rendering the contract ID.
   */
  private async _loadContractName(
    claimRouteId: string,
    loadRequestId: number
  ): Promise<void> {
    const contractId = this.detailsTabContractId

    if (!contractId) {
      return
    }

    this.contractNameLoader.setIsLoading(true)

    try {
      const response =
        await this.environment.contractsRestService.getContractDetails({
          id: contractId
        })

      if (!this._isActiveLoadRequest(claimRouteId, loadRequestId)) {
        return
      }

      const contract = new ContractEntity(response)

      this._setContractName(contract.contractName)
      this.contractNameLoader.setIsLoading(false)
    } catch (error) {
      if (!this._isActiveLoadRequest(claimRouteId, loadRequestId)) {
        return
      }

      this.logger.error(
        'ClaimFlowClaimDetailsRouteStore: failed to load contract name',
        error
      )

      this.contractNameLoader.setError(error)
    }
  }

  /**
   * Loads the active claim's services from the claim-scoped
   * `/beta/claims/{id}/services` sub-resource, addressed by the same route
   * document id the claim itself loads by — organization scoping and
   * business-id resolution happen server-side. The rows carry the ingest-
   * computed `denial_code_items` (paid → empty, adjusted/denied → aggregated
   * with the `(unknown)` sentinel), so the Services tab stays in lockstep
   * with the dedicated services grid.
   *
   * Pages through the endpoint until `hasMore` is false: pageSize is capped at
   * the ListParams `MAX_PAGINATION_SIZE` (1000, enforced by the request-schema
   * validator), so a claim with more services than the cap would 400 if we
   * asked for them in one shot. In practice claims carry a small handful of
   * lines, so the loop is almost always a single iteration.
   *
   * Drives `servicesLoader`: the Services tab renders from these rows, so a
   * failure surfaces as the tab's error state (the details tab is unaffected —
   * the main claim load governs the overall page state).
   */
  private async _loadClaimServices(
    claimRouteId: string,
    loadRequestId: number
  ): Promise<void> {
    const pageSize = CommonDomain.paginationDefaultValues.MAX_PAGINATION_SIZE

    this.servicesLoader.setIsLoading(true)

    try {
      const services: ClaimFlowV2ServiceEntity[] = []
      let startRow = 0
      let hasMore = true

      while (hasMore) {
        const response =
          await this.environment.claimsV2RestService.getClaimServices(
            { id: claimRouteId },
            {
              startRow,
              pageSize,
              selectedFilters: {},
              // Global org-picker scope (may be "all orgs" when unset); the
              // server resolves the claim within it, mirroring `getClaim`.
              organizationIds: v2ListOrganizationIds(this.rootStore)
            }
          )

        if (!this._isActiveLoadRequest(claimRouteId, loadRequestId)) {
          return
        }

        for (const item of response.data) {
          services.push(
            ClaimFlowV2ServiceEntity.createEntity(item, { t: this.t })
          )
        }

        hasMore = response.metadata.pagination?.hasMore ?? false
        startRow += response.data.length

        // Defensive: if the server ever returns hasMore=true with a zero-length
        // page (a broken response), don't spin forever. Break out and use what
        // we've collected so far.
        if (response.data.length === 0) {
          break
        }
      }

      this._setServices(services)
      this.servicesLoader.setIsLoading(false)
    } catch (error) {
      if (!this._isActiveLoadRequest(claimRouteId, loadRequestId)) {
        return
      }

      this.logger.error(
        'ClaimFlowClaimDetailsRouteStore: failed to load claim services',
        error
      )
      this._setServices([])
      this.servicesLoader.setError(error)
    }
  }

  /**
   * Builds a useful approved-state summary with payment and timeline context.
   */
  private _buildApprovedClaimReviewSummary(): string {
    const servicesCount =
      this.services.length || this.$claim?.servicesCount || 0
    const paidAmount = this.$claim?.paidAmount ?? 0
    const billedAmount = this.$claim?.billedAmount ?? 0
    const allowedAmount = this.$claim?.allowedAmount ?? 0
    const hasPaymentSnapshot =
      paidAmount > 0 || billedAmount > 0 || allowedAmount > 0

    const summaryLines: string[] = [
      this.t(
        'routes.claimFlow.2.claimDetails.cards.claimReviewSummary.approvedIntro'
      )
    ]

    if (servicesCount > 0) {
      summaryLines.push(
        this.t(
          servicesCount === 1
            ? 'routes.claimFlow.2.claimDetails.cards.claimReviewSummary.servicesSummary_one'
            : 'routes.claimFlow.2.claimDetails.cards.claimReviewSummary.servicesSummary_other',
          { count: servicesCount }
        )
      )
    }

    if (hasPaymentSnapshot) {
      const paymentLine =
        allowedAmount > 0
          ? this.t(
              'routes.claimFlow.2.claimDetails.cards.claimReviewSummary.paymentSnapshotWithAllowed',
              {
                paidAmount,
                billedAmount,
                allowedAmount
              }
            )
          : this.t(
              'routes.claimFlow.2.claimDetails.cards.claimReviewSummary.paymentSnapshotWithoutAllowed',
              {
                paidAmount,
                billedAmount
              }
            )

      summaryLines.push(paymentLine)
    }

    if (this.claimConfidenceScore > 0) {
      summaryLines.push(
        this.t(
          'routes.claimFlow.2.claimDetails.cards.claimReviewSummary.recommendationConfidence',
          {
            confidenceScore: this.claimConfidenceScore
          }
        )
      )
    }

    return summaryLines
      .map((line, index) => (index === 0 ? line : `- ${line}`))
      .join('\n')
  }

  /**
   * Resolves the latest adjudication timestamp from the loaded claim's last
   * updated time, falling back to its source-modified time.
   */
  private _resolveLastUpdatedDate(): Date | null {
    return (
      this.$claim?.lastUpdated ??
      isoStringToDateOrNull(this.$claim?.sourceModifiedAt)
    )
  }

  /**
   * Builds one recommended action from a claim service line.
   */
  private _buildRecommendedAction(
    service: ClaimEntity['services'][number]
  ): ClaimDetailRecommendedAction | null {
    if (!service?.id) {
      return null
    }

    const enhancedRecommendation =
      service.recommendation?.enhanced_recommendation
    const primaryDescription =
      enhancedRecommendation?.reasoning?.trim() ??
      service.recommendation?.summary?.trim() ??
      ''

    const fallbackDescription =
      (service.adjustments ?? [])
        .map(adjustment => adjustment.description?.trim())
        .find(description => Boolean(description)) ??
      this.t(
        'routes.claimFlow.2.claimDetails.recommendedActions.fallbackDescription'
      )

    const description = primaryDescription || fallbackDescription
    const actionPath =
      enhancedRecommendation?.action_path ??
      this._inferActionPathFromDescription(description)
    const procedureCode = service.procedure?.value ?? service.id

    return {
      id: `${service.id}-${actionPath}`,
      serviceId: service.id,
      title: this._resolveActionTitle(actionPath, procedureCode),
      description,
      actionPath,
      tone: this._resolveActionTone(actionPath, description)
    }
  }

  /**
   * Infers the most likely action path from recommendation text when enhanced fields are unavailable.
   */
  private _inferActionPathFromDescription(
    description: string
  ): ClaimDetailActionPath {
    const normalizedDescription = description.toLowerCase()

    if (normalizedDescription.includes('appeal')) {
      return 'appeal_admin'
    }

    if (
      normalizedDescription.includes('resubmit') ||
      normalizedDescription.includes('correct')
    ) {
      return 'corrected_claim'
    }

    return 'unclear'
  }

  /**
   * Resolves user-facing action title by action path and procedure code.
   */
  private _resolveActionTitle(
    actionPath: ClaimDetailActionPath,
    procedureCode: string
  ): string {
    if (actionPath === 'appeal_admin') {
      return this.t(
        'routes.claimFlow.2.claimDetails.recommendedActions.title.appeal',
        {
          procedureCode
        }
      )
    }

    if (actionPath === 'corrected_claim') {
      return this.t(
        'routes.claimFlow.2.claimDetails.recommendedActions.title.corrected',
        {
          procedureCode
        }
      )
    }

    return this.t(
      'routes.claimFlow.2.claimDetails.recommendedActions.title.review',
      {
        procedureCode
      }
    )
  }

  /**
   * Resolves action tone for the recommendation cards.
   */
  private _resolveActionTone(
    actionPath: ClaimDetailActionPath,
    description: string
  ): ClaimDetailActionTone {
    if (actionPath === 'appeal_admin' || actionPath === 'corrected_claim') {
      return 'positive'
    }

    const normalizedDescription = description.toLowerCase()

    if (
      normalizedDescription.includes('write off') ||
      normalizedDescription.includes('do not resubmit')
    ) {
      return 'neutral'
    }

    return 'neutral'
  }

  /**
   * Builds one Services-tab ActionCard view model from a claim service entity.
   */
  private _buildServicesTabCardItem(
    service: ClaimFlowV2ServiceEntity
  ): ClaimFlowClaimDetailsServiceCardItem {
    const status = service.serviceStatus
    const presentation = SERVICES_TAB_CARD_STATUS_PRESENTATION[status]
    const procedureCode = service.procedureCode?.trim() || service.id
    const procedureDescription =
      service.description.trim() ||
      this.t('routes.claimFlow.2.claimDetails.tabs.services.unknownProcedure')

    const title = `${procedureCode} - ${procedureDescription}`
    const description = this._resolveServicesTabCardDescription(status, service)
    const denialCodeItems = this._resolveServicesTabCardDenialCodeItems(service)
    const amount = this._resolveServicesTabCardAmount(status, service)

    return {
      id: service.id,
      serviceId: service.id,
      title,
      description,
      status,
      statusLabel: this.t(presentation.statusLabelKey),
      amount,
      amountLabel: this.t('common.currency', { amount }),
      amountTone: presentation.amountTone,
      tone: presentation.tone,
      denialCodeItems
    }
  }

  /**
   * Resolves descriptive body text for a Services-tab card. Denied/adjusted
   * cards show the service's first denial-code description (the ingest-
   * aggregated CARC/RARC copy) with the status-specific fallback copy; paid
   * cards always show the paid copy.
   */
  private _resolveServicesTabCardDescription(
    status: ClaimFlowClaimDetailsServiceCardStatus,
    service: ClaimFlowV2ServiceEntity
  ): string {
    const { descriptionFallbackKey } =
      SERVICES_TAB_CARD_STATUS_PRESENTATION[status]

    if (status === 'paid') {
      return this.t(descriptionFallbackKey)
    }

    return service.firstDenialCodeDescription ?? this.t(descriptionFallbackKey)
  }

  /**
   * Resolves the amount value shown in the Services-tab amount pill.
   */
  private _resolveServicesTabCardAmount(
    status: ClaimFlowClaimDetailsServiceCardStatus,
    service: ClaimFlowV2ServiceEntity
  ): number {
    if (status === 'denied') {
      return service.deniedAmount ?? 0
    }

    if (status === 'paid') {
      return service.paidAmount ?? 0
    }

    return service.allowedAmount ?? 0
  }

  /**
   * Resolves denial-code tag items for a Services-tab card from the entity's
   * pre-aggregated `denialCodeItems` — same source of truth as the dedicated
   * services grid, so the two stay in lockstep (paid → no badges,
   * adjusted/denied → their codes, `(unknown)` sentinel translated by the
   * entity, `carcs[]`/`rarcs[]` array entries included).
   */
  private _resolveServicesTabCardDenialCodeItems(
    service: ClaimFlowV2ServiceEntity
  ): ClaimFlowClaimDetailsServiceCardDenialCodeItem[] {
    return service.denialCodeItems.map(item => ({
      id: item.code,
      code: item.code
    }))
  }
}
