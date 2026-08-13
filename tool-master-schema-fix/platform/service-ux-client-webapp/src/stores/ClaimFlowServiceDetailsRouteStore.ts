import { action, computed, makeObservable, observable } from 'mobx'
import type { ReactElement } from 'react'
import { NOT_FOUND_REASON } from '@/library-common-resources/errors/exceptions'
import type { Schemas } from '@/library-common-resources/schemas'
import type { ClaimsV2Domain } from '@/library-common-resources/validators/domains/ClaimsV2'
import type { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import { isServicePaid } from '@/library-common-resources/validators/domains/Common/entities/serviceStatus'
import type { RecoveryTimelineDomain } from '@/library-common-resources/validators/domains/RecoveryTimeline'
import type { ServiceDomain } from '@/library-common-resources/validators/domains/Service'
import { buildServiceAppealComparisonData } from '@/src/entities/appealComparison'
import { ClaimFlowV2ServiceEntity } from '@/src/entities/ClaimFlowV2ServiceEntity'
import { formatAppealDueDate } from '@/src/libs/helpers/appealDeadline'
import { getNotFoundReason } from '@/src/libs/helpers/isNotFoundError'
import { BaseStore } from '@/src/stores/BaseStore'
import { v2ListOrganizationIds } from '@/src/stores/ClaimFlowV2/v2GridOrganizationScope'
import { ClaimFlowRecommendationFeedbackStore } from '@/src/stores/feedback/ClaimFlowRecommendationFeedbackStore'
import { LoaderStore } from '@/src/stores/LoaderStore'
import type { RootStore } from '@/src/stores/RootStore'
import { getTruePayContractStandardChargesLocation } from '@/src/utils/truePayNavigation'

export type ClaimFlowServiceRecommendedActionPath =
  | 'appeal_admin'
  | 'corrected_claim'
  | 'unclear'

export type ClaimFlowServiceRecommendedActionTone = 'positive' | 'neutral'

export interface ClaimFlowServiceRecommendedAction {
  id: string
  title: string
  markdown: string
  confidenceScore: number | null
  tone: ClaimFlowServiceRecommendedActionTone
}

export type ClaimFlowServiceAppealComparisonCategory = 'procedure' | 'diagnosis'

export type ClaimFlowServiceAppealComparisonRecommendationTone =
  | 'positive'
  | 'neutral'

export interface ClaimFlowServiceAppealComparisonValueItem {
  id: string
  primary: string
  secondary: string | null
}

export interface ClaimFlowServiceDocumentationNeededItem {
  id: string
  label: string
}

export interface ClaimFlowServiceAppealComparisonRow {
  id: string
  category: ClaimFlowServiceAppealComparisonCategory
  thisClaimValues: ClaimFlowServiceAppealComparisonValueItem[]
  recommendationValues: ClaimFlowServiceAppealComparisonValueItem[]
  recommendationTone: ClaimFlowServiceAppealComparisonRecommendationTone
}

/**
 * Store for Claim Flow v2 service details route data and navigation state.
 */
export class ClaimFlowServiceDetailsRouteStore extends BaseStore {
  @observable private $serviceId: string | null = null
  @observable private $orgId: string | null = null
  @observable private $service: ClaimFlowV2ServiceEntity | null = null
  // Set when the requested business id matched services across multiple
  // organizations and no orgId was provided — the candidates to disambiguate.
  @observable private $ambiguousMatches:
    | ServiceDomain.ServiceMatchSummary[]
    | null = null
  @observable private $loadErrorReason: string | null = null
  @observable private $serviceDetails: Schemas.Service | null = null
  @observable private $claimSummary: ClaimsV2Domain.ClaimsV2ListItem | null =
    null
  @observable private $claimOrganizationId: string | null = null
  @observable
  private $timeline: RecoveryTimelineDomain.RecoveryTimelineResponse | null =
    null

  // claimRouteId parameter from the last loadServiceDetails call — used solely
  // for the dedup guard. Distinct from the computed claimRouteId getter, which
  // returns the resolved id from the claim summary response.
  private _requestedClaimRouteId: string | null = null

  public readonly loader = new LoaderStore(this.rootStore)
  public readonly timelineLoader = new LoaderStore(this.rootStore)

  /**
   * Feedback store wired for the recommended-actions card on this route.
   * Owns its own submission lifecycle; the route store only resets it when
   * the active service changes.
   */
  public readonly recommendationFeedback =
    new ClaimFlowRecommendationFeedbackStore(this.rootStore, () => ({
      serviceId: this.$serviceId,
      recommendation: this.recommendedActions[0] ?? null,
      claimRouteId: this.claimRouteId,
      encounterId: this.$service?.encounterId,
      organizationId: this.$claimOrganizationId
    }))

  private _loadRequestId = 0
  // Org-picker scope applied to the last load. A change must bypass the dedup
  // guard so the detail (or disambiguation set) re-narrows when the global org
  // picker changes, even though the serviceId/orgId are unchanged.
  private _loadedOrganizationScopeKey: string | null = null

  constructor(rootStore: RootStore) {
    super(rootStore, null)
    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Loads service details for the active service ID.
   */
  async loadServiceDetails(
    serviceId: string,
    orgId?: string,
    claimRouteId?: string
  ): Promise<void> {
    if (!serviceId) {
      this._clearState()
      return
    }

    const normalizedOrgId = orgId ?? null
    const normalizedClaimRouteId = claimRouteId ?? null
    const organizationScopeKey = this._currentOrganizationScopeKey()

    if (
      this.$serviceId === serviceId &&
      this.$orgId === normalizedOrgId &&
      this._requestedClaimRouteId === normalizedClaimRouteId &&
      this._loadedOrganizationScopeKey === organizationScopeKey &&
      (this.$service !== null || this.$ambiguousMatches !== null) &&
      !this.loader.isLoading &&
      !this.loader.isError
    ) {
      return
    }

    const loadRequestId = this._nextLoadRequestId()
    this._loadedOrganizationScopeKey = organizationScopeKey

    this._setServiceId(serviceId)
    this._setOrgId(normalizedOrgId)
    this._requestedClaimRouteId = normalizedClaimRouteId
    this._setService(null)
    this._setAmbiguousMatches(null)
    this._setLoadErrorReason(null)
    this._setServiceDetails(null)
    this._setClaimSummary(null)
    this._setClaimOrganizationId(null)
    this._setTimeline(null)
    this.recommendationFeedback.reset()
    this.loader.setIsLoading(true)
    this.timelineLoader.reset()

    try {
      const response = await this.environment.serviceV2RestService.getService(
        { serviceId },
        v2ListOrganizationIds(this.rootStore),
        orgId,
        claimRouteId
      )

      if (!this._isLatestLoadRequest(loadRequestId)) {
        return
      }

      // The business id spans multiple organizations — show the disambiguation
      // screen instead of an arbitrary service.
      if (response.matchType === 'ambiguous') {
        this._setAmbiguousMatches(response.matches)
        this.loader.setIsLoading(false)
        return
      }

      const serviceEntity = ClaimFlowV2ServiceEntity.createEntity(response, {
        t: this.t
      })

      this._setService(serviceEntity)

      if (serviceEntity.claimId) {
        const claimSummary = await this._loadClaimSummary(
          serviceEntity.claimId,
          loadRequestId
        )

        if (claimSummary?.id) {
          await this._loadServiceFromClaim(
            claimSummary.id,
            serviceId,
            loadRequestId
          )
        }
      }

      if (!this._isLatestLoadRequest(loadRequestId)) {
        return
      }

      this.loader.setIsLoading(false)

      // Fire timeline load in parallel (non-blocking for the main content),
      // narrowed to the resolved organization so a colliding business id can't
      // merge another org's services into the timeline.
      this._loadTimeline(serviceId, response.organizationId, loadRequestId)
    } catch (error) {
      if (!this._isLatestLoadRequest(loadRequestId)) {
        return
      }

      this._setLoadErrorReason(getNotFoundReason(error) ?? null)
      this.loader.setError(error)
    }
  }

  /**
   * Handles back navigation from service details.
   * Navigates to the parent claim's services tab when the claim route ID is
   * known; falls back to the services list when the claim hasn't loaded yet.
   */
  navigateBack(): void {
    const claimRouteId = this.claimRouteId

    if (claimRouteId) {
      this.ui.navigate({
        to: '/claim-flow/2/claims/$claimId/services',
        params: { claimId: claimRouteId }
      })
      return
    }

    this.ui.navigate({ to: '/claim-flow/2/services' })
  }

  /**
   * Navigates to a placeholder service-agent details route.
   */
  navigateToAgent(agentId: string): void {
    if (!this.$serviceId || !agentId) {
      return
    }

    this.ui.navigate({
      to: '/claim-flow/2/services/$serviceId/agents/$agentId/details',
      params: {
        serviceId: this.$serviceId,
        agentId
      }
    })
  }

  /**
   * Computed Properties
   */

  @computed
  get service(): ClaimFlowV2ServiceEntity | null {
    return this.$service
  }

  /**
   * Candidate services when the requested business id matched more than one
   * organization. Non-empty means the route should render the disambiguation
   * screen instead of the detail tabs.
   */
  @computed
  get ambiguousMatches(): ServiceDomain.ServiceMatchSummary[] {
    return this.$ambiguousMatches ?? []
  }

  @computed
  get isAmbiguous(): boolean {
    return (this.$ambiguousMatches?.length ?? 0) > 0
  }

  /**
   * Whether the not-found state should attribute the miss to organization scope.
   * Prefers the server's deterministic 404 `reason` (`organization_scope`); falls
   * back to the heuristic "a narrowed org selection is active" otherwise.
   */
  @computed
  get shouldShowOrgScopeNotFoundHint(): boolean {
    if (this.$loadErrorReason === NOT_FOUND_REASON.organizationScope) {
      return true
    }
    return (v2ListOrganizationIds(this.rootStore)?.length ?? 0) > 0
  }

  @computed
  get serviceDetails(): Schemas.Service | null {
    return this.$serviceDetails
  }

  /**
   * Returns the single recommended action for this service, or an empty list
   * when the service has been paid in full (approved) — paid services have no
   * actionable denial information to act on.
   */
  @computed
  get recommendedActions(): ClaimFlowServiceRecommendedAction[] {
    const service = this.$serviceDetails

    if (!service || isServicePaid(service)) {
      return []
    }

    const recommendedAction = this._buildRecommendedAction(service)
    return recommendedAction ? [recommendedAction] : []
  }

  @computed
  get recommendedActionsConfidenceScore(): number | null {
    return this.recommendedActions[0]?.confidenceScore ?? null
  }

  @computed
  get recommendedActionsDeadline(): ReactElement | null {
    const appealDueDateLabel = formatAppealDueDate(
      this.serviceAppealDaysUntilDue
    )

    if (!appealDueDateLabel) {
      return null
    }

    return this.ui.tReact(
      'routes.claimFlow.2.serviceDetails.recommendedActions.deadline',
      {
        date: appealDueDateLabel
      }
    )
  }

  @computed
  get appealComparisonRows(): ClaimFlowServiceAppealComparisonRow[] {
    const service = this.$serviceDetails

    if (!service?.id || !service.recommendation) {
      return []
    }

    const comparisonData = buildServiceAppealComparisonData(service)
    const procedureRow = comparisonData.procedure
      ? this._buildAppealComparisonDiffRow(service.id, 'procedure', [
          comparisonData.procedure
        ])
      : null
    const diagnosisRow = this._buildAppealComparisonDiffRow(
      service.id,
      'diagnosis',
      comparisonData.diagnoses
    )

    return [procedureRow, diagnosisRow].filter(
      (row): row is ClaimFlowServiceAppealComparisonRow => row !== null
    )
  }

  @computed
  get documentationNeededItems(): ClaimFlowServiceDocumentationNeededItem[] {
    const serviceId = this.$serviceDetails?.id ?? this.$serviceId ?? 'service'

    return this._getDocumentationNeeded(this.$serviceDetails).map(
      (label, index) => ({
        id: `${serviceId}-documentation-needed-${index}`,
        label
      })
    )
  }

  @computed
  get isRecommendationFeedbackAvailable(): boolean {
    return this.recommendationFeedback.isAvailable
  }

  @computed
  get activeServiceId(): string | null {
    return this.$serviceId
  }

  @computed
  get timeline(): RecoveryTimelineDomain.RecoveryTimelineResponse | null {
    return this.$timeline
  }

  @computed
  get isTimelineLoading(): boolean {
    return this.timelineLoader.isLoading
  }

  @computed
  get hasTimelineLoadError(): boolean {
    return this.timelineLoader.isError
  }

  @computed
  get encounterId(): string | undefined {
    return this.$service?.encounterId
  }

  /**
   * Owning organization id of the resolved service, sourced from its claim. Used
   * to scope the outgoing encounter link (a business id that can span orgs) so it
   * resolves directly instead of disambiguating.
   */
  @computed
  get organizationId(): string | undefined {
    return this.$claimOrganizationId ?? undefined
  }

  @computed
  get claimDisplayId(): string | undefined {
    return this.$claimSummary?.claimId ?? this.$service?.claimId
  }

  @computed
  get claimRouteId(): string | undefined {
    return this.$claimSummary?.id
  }

  /**
   * Gets the contract ID for the details tab from the claim summary.
   *
   * Sourced from the `contractId` computed field on `ClaimsV2ListItem`. Returns
   * null when the claim has no associated contract so the UI can hide the
   * "Allowed Amount" link.
   */
  @computed
  get detailsTabContractId(): string | null {
    const contractId = this.$claimSummary?.contractId

    if (typeof contractId !== 'string') {
      return null
    }

    const trimmedContractId = contractId.trim()

    return trimmedContractId.length > 0 ? trimmedContractId : null
  }

  /**
   * Gets the procedure code for this service, used to filter the True Pay
   * standard charges page linked from "Allowed Amount".
   */
  @computed
  get detailsTabProcedureCodes(): string[] {
    const code = this.$service?.procedureCode
    return code ? [code] : []
  }

  /**
   * Gets the location for the "Allowed Amount" link to the True Pay standard
   * charges page, scoped to the service's contract and procedure code. Returns
   * null when there is no contract to link to, so the UI can hide the action.
   */
  @computed
  get contractStandardChargesLocation(): ReturnType<
    typeof getTruePayContractStandardChargesLocation
  > {
    return getTruePayContractStandardChargesLocation({
      contractId: this.detailsTabContractId,
      codes: this.detailsTabProcedureCodes
    })
  }

  @computed
  get serviceDisplayId(): string {
    return this.$service?.id ?? this.$serviceId ?? this.t('common.loading')
  }

  @computed
  get breadcrumbDisplayId(): string | undefined {
    return this.$service?.id ?? this.$serviceId ?? undefined
  }

  @computed
  get serviceTitle(): string {
    return this.t('routes.claimFlow.2.serviceDetails.utilityBar.title', {
      id: this.serviceDisplayId
    })
  }

  @computed
  get serviceHeadline(): string {
    if (!this.$service) {
      return this.t('common.loading')
    }

    const headlineParts = [
      this.$service.procedureCode,
      this.$service.description
    ].filter(
      (value): value is string => typeof value === 'string' && value.length > 0
    )

    if (headlineParts.length > 0) {
      return headlineParts.join(' - ')
    }

    return this.serviceDisplayId
  }

  @computed
  get overviewCardIssueItems(): CommonDomain.DenialCodeItem[] {
    // Denial codes are pre-aggregated at ingest (paid services suppressed,
    // '(unknown)' sentinel applied) and stored per service on claim_services; the
    // service entity surfaces them from the API. Read directly — no read-time
    // aggregation — so the overview card matches the services grid and the filter.
    return this.$service?.denialCodeItems ?? []
  }

  @computed
  get serviceAppealStatus(): ClaimFlowV2ServiceEntity['appealStatus'] | null {
    return this.$service?.appealStatus ?? null
  }

  @computed
  get serviceAppealDaysUntilDue(): number | null {
    if (!this.$service) {
      return null
    }

    return this.$service.daysUntilDue
  }

  @computed
  get isServiceLoading(): boolean {
    return this.loader.isLoading
  }

  @computed
  get hasServiceLoadError(): boolean {
    return this.loader.isError
  }

  /**
   * Actions
   */

  @action
  private _setServiceId(serviceId: string | null): void {
    this.$serviceId = serviceId
  }

  @action
  private _setOrgId(orgId: string | null): void {
    this.$orgId = orgId
  }

  @action
  private _setService(service: ClaimFlowV2ServiceEntity | null): void {
    this.$service = service
  }

  @action
  private _setAmbiguousMatches(
    matches: ServiceDomain.ServiceMatchSummary[] | null
  ): void {
    this.$ambiguousMatches = matches
  }

  @action
  private _setLoadErrorReason(reason: string | null): void {
    this.$loadErrorReason = reason
  }

  @action
  private _setServiceDetails(serviceDetails: Schemas.Service | null): void {
    this.$serviceDetails = serviceDetails
  }

  @action
  private _setClaimSummary(
    claimSummary: ClaimsV2Domain.ClaimsV2ListItem | null
  ): void {
    this.$claimSummary = claimSummary
  }

  @action
  private _setClaimOrganizationId(organizationId: string | null): void {
    this.$claimOrganizationId = organizationId
  }

  @action
  private _setTimeline(
    timeline: RecoveryTimelineDomain.RecoveryTimelineResponse | null
  ): void {
    this.$timeline = timeline
  }

  @action
  private _clearState(): void {
    this._setServiceId(null)
    this._setOrgId(null)
    this._requestedClaimRouteId = null
    this._setService(null)
    this._setAmbiguousMatches(null)
    this._setLoadErrorReason(null)
    this._setServiceDetails(null)
    this._setClaimSummary(null)
    this._setClaimOrganizationId(null)
    this._setTimeline(null)
    this.recommendationFeedback.reset()
    this.loader.reset()
    this.timelineLoader.reset()
  }

  /**
   * Private Methods
   */

  private async _loadTimeline(
    serviceId: string,
    orgId: string | undefined,
    loadRequestId: number
  ): Promise<void> {
    if (!this._isLatestLoadRequest(loadRequestId)) {
      return
    }

    this.timelineLoader.setIsLoading(true)

    try {
      const timeline =
        await this.environment.recoveryTimelineRestService.getServiceTimeline(
          serviceId,
          v2ListOrganizationIds(this.rootStore),
          orgId
        )

      if (!this._isLatestLoadRequest(loadRequestId)) {
        return
      }

      this._setTimeline(timeline)
      this.timelineLoader.setIsLoading(false)
    } catch (error) {
      if (!this._isLatestLoadRequest(loadRequestId)) {
        return
      }

      this.timelineLoader.setError(error)
    }
  }

  private _currentOrganizationScopeKey(): string {
    return (v2ListOrganizationIds(this.rootStore) ?? []).join(',')
  }

  private _nextLoadRequestId(): number {
    this._loadRequestId += 1
    return this._loadRequestId
  }

  private _isLatestLoadRequest(loadRequestId: number): boolean {
    return loadRequestId === this._loadRequestId
  }

  private async _loadClaimSummary(
    claimDisplayId: string,
    loadRequestId: number
  ): Promise<ClaimsV2Domain.ClaimsV2ListItem | null> {
    try {
      const response = await this.environment.claimsV2RestService.getClaims({
        startRow: 0,
        pageSize: 1,
        selectedFilters: {
          id: [claimDisplayId]
        },
        organizationIds: v2ListOrganizationIds(this.rootStore)
      })

      if (!this._isLatestLoadRequest(loadRequestId)) {
        return null
      }

      const claimSummary =
        response.data.find(item => item.claimId === claimDisplayId) ?? null

      this._setClaimSummary(claimSummary)

      return claimSummary
    } catch (error) {
      if (!this._isLatestLoadRequest(loadRequestId)) {
        return null
      }

      this.logger.error(
        'ClaimFlowServiceDetailsRouteStore: failed to load claim summary',
        error
      )

      this._setClaimSummary(null)

      return null
    }
  }

  private async _loadServiceFromClaim(
    claimRouteId: string,
    serviceId: string,
    loadRequestId: number
  ): Promise<void> {
    try {
      const claim = await this.environment.claimsV2RestService.getClaim(
        { id: claimRouteId },
        v2ListOrganizationIds(this.rootStore)
      )

      if (!this._isLatestLoadRequest(loadRequestId)) {
        return
      }

      this._setClaimOrganizationId(claim.organization_id ?? null)

      const normalizedRequestedServiceId = this._normalizeServiceId(
        serviceId,
        claimRouteId
      )

      const serviceDetails =
        claim.services?.find(service => {
          return (
            this._normalizeServiceId(service.id, claimRouteId) ===
            normalizedRequestedServiceId
          )
        }) ?? null

      if (!serviceDetails) {
        this.logger.error(
          'ClaimFlowServiceDetailsRouteStore: service missing from claim details',
          {
            claimRouteId,
            serviceId
          }
        )
      }

      this._setServiceDetails(serviceDetails)
    } catch (error) {
      if (!this._isLatestLoadRequest(loadRequestId)) {
        return
      }

      this.logger.error(
        'ClaimFlowServiceDetailsRouteStore: failed to load detailed service',
        error
      )

      this._setServiceDetails(null)
    }
  }

  private _normalizeServiceId(serviceId: string, claimRouteId: string): string {
    const compositeSuffix = `_${claimRouteId}`

    if (!serviceId.endsWith(compositeSuffix)) {
      return serviceId
    }

    return serviceId.slice(0, -compositeSuffix.length)
  }

  private _buildAppealComparisonDiffRow(
    serviceId: string,
    category: ClaimFlowServiceAppealComparisonCategory,
    items: Array<{
      originalValue?: string | null
      originalDescription?: string | null
      value?: string | null
      description?: string | null
    }>
  ): ClaimFlowServiceAppealComparisonRow | null {
    const thisClaimValues = items.flatMap((item, index) => {
      const valueItem = this._buildAppealComparisonValueItem(
        `${serviceId}-${category}-claim-${index}`,
        item.originalValue,
        item.originalDescription
      )

      return valueItem ? [valueItem] : []
    })
    const recommendationValues = items.flatMap((item, index) => {
      const valueItem = this._buildAppealComparisonValueItem(
        `${serviceId}-${category}-recommendation-${index}`,
        item.value,
        item.description
      )

      return valueItem ? [valueItem] : []
    })

    if (thisClaimValues.length === 0 && recommendationValues.length === 0) {
      return null
    }

    return {
      id: `${serviceId}-${category}`,
      category,
      thisClaimValues,
      recommendationValues,
      recommendationTone:
        recommendationValues.length > 0 ? 'positive' : 'neutral'
    }
  }

  private _buildAppealComparisonValueItem(
    id: string,
    primary: string | null | undefined,
    secondary: string | null | undefined
  ): ClaimFlowServiceAppealComparisonValueItem | null {
    const normalizedPrimary = primary?.trim()

    if (!normalizedPrimary) {
      return null
    }

    const normalizedSecondary = secondary?.trim()

    return {
      id,
      primary: normalizedPrimary,
      secondary:
        normalizedSecondary && normalizedSecondary !== normalizedPrimary
          ? normalizedSecondary
          : null
    }
  }

  private _buildRecommendedAction(
    service: Schemas.Service | null
  ): ClaimFlowServiceRecommendedAction | null {
    if (!service?.id) {
      return null
    }

    const enhancedRecommendation =
      service.recommendation?.enhanced_recommendation
    const summary =
      enhancedRecommendation?.summary?.trim() ||
      service.recommendation?.summary?.trim() ||
      ''
    const fallbackDescription = this.t(
      'routes.claimFlow.2.claimDetails.recommendedActions.fallbackDescription'
    )
    const documentationNeeded = this._getDocumentationNeeded(service)
    const markdownSections = [summary]

    if (documentationNeeded.length > 0) {
      markdownSections.push(
        [
          this.t(
            'routes.claimFlow.2.serviceDetails.recommendedActions.supportingDocumentationTitle'
          ),
          '',
          ...documentationNeeded.map(item => `- ${item}`)
        ].join('\n')
      )
    }

    const markdown =
      markdownSections.filter(section => section.length > 0).join('\n\n') ||
      fallbackDescription
    const actionPath =
      enhancedRecommendation?.action_path ??
      this._inferActionPathFromDescription(markdown)
    const procedureCode = service.procedure?.value ?? service.id

    return {
      id: `${service.id}-${actionPath}`,
      title: this._resolveRecommendedActionTitle(actionPath, procedureCode),
      markdown,
      confidenceScore: this._resolveConfidenceScore(service),
      tone: this._resolveRecommendedActionTone(actionPath, markdown)
    }
  }

  private _resolveConfidenceScore(service: Schemas.Service): number | null {
    const rawConfidenceScore =
      service.recommendation?.enhanced_recommendation?.confidence_score ??
      service.recommendation?.confidence_score

    if (
      typeof rawConfidenceScore !== 'number' ||
      !Number.isFinite(rawConfidenceScore)
    ) {
      return null
    }

    const normalizedConfidenceScore =
      rawConfidenceScore > 1 ? rawConfidenceScore : rawConfidenceScore * 100
    const clampedConfidenceScore = Math.min(
      100,
      Math.max(0, normalizedConfidenceScore)
    )

    return Math.round(clampedConfidenceScore)
  }

  private _getDocumentationNeeded(
    service: Schemas.Service | null | undefined
  ): string[] {
    return (
      service?.recommendation?.enhanced_recommendation?.documentation_needed
        ?.map(item => item.trim())
        .filter(item => item.length > 0) ?? []
    )
  }

  private _inferActionPathFromDescription(
    description: string
  ): ClaimFlowServiceRecommendedActionPath {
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

  private _resolveRecommendedActionTitle(
    actionPath: ClaimFlowServiceRecommendedActionPath,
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

  private _resolveRecommendedActionTone(
    actionPath: ClaimFlowServiceRecommendedActionPath,
    description: string
  ): ClaimFlowServiceRecommendedActionTone {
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
}
