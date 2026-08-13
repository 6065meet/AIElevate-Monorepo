import { action, computed, makeObservable, observable } from 'mobx'
import { NOT_FOUND_REASON } from '@/library-common-resources/errors/exceptions'
import type { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import type { EncounterDomain } from '@/library-common-resources/validators/domains/Encounter'
import type { RecoveryTimelineDomain } from '@/library-common-resources/validators/domains/RecoveryTimeline'
import { ContractEntity } from '@/src/entities/ContractEntity'
import { getNotFoundReason } from '@/src/libs/helpers/isNotFoundError'
import { BaseStore } from '@/src/stores/BaseStore'
import { v2ListOrganizationIds } from '@/src/stores/ClaimFlowV2/v2GridOrganizationScope'
import { LoaderStore } from '@/src/stores/LoaderStore'
import type { RootStore } from '@/src/stores/RootStore'
import { getTruePayContractStandardChargesLocation } from '@/src/utils/truePayNavigation'

/**
 * Store for Claim Flow v2 encounter details route data and navigation state.
 */
export class ClaimFlowEncounterDetailsRouteStore extends BaseStore {
  @observable private $encounterId: string | null = null
  @observable private $orgId: string | null = null
  @observable private $encounter: EncounterDomain.EncounterGetDetail | null =
    null
  // Set when the requested business id matched encounters across multiple
  // organizations and no orgId was provided — the candidates to disambiguate.
  @observable private $ambiguousMatches:
    | EncounterDomain.EncounterMatchSummary[]
    | null = null
  @observable
  private $timeline: RecoveryTimelineDomain.RecoveryTimelineResponse | null =
    null
  @observable private $encounterClaimContractId: string | null = null
  @observable private $contractName: string | null = null
  @observable private $encounterClaimProcedureCodes: string[] = []
  @observable private $loadErrorReason: string | null = null

  public readonly loader = new LoaderStore(this.rootStore)
  public readonly timelineLoader = new LoaderStore(this.rootStore)
  public readonly encounterClaimLoader = new LoaderStore(this.rootStore)
  public readonly contractNameLoader = new LoaderStore(this.rootStore)

  private _loadRequestId = 0
  // Org-picker scope applied to the last load. A change must bypass the dedup
  // guard so the detail (or disambiguation set) re-narrows when the global org
  // picker changes, even though the encounterId/orgId are unchanged.
  private _loadedOrganizationScopeKey: string | null = null

  constructor(rootStore: RootStore) {
    super(rootStore, null)
    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Loads encounter details for the active encounter ID.
   */
  async loadEncounterDetails(
    encounterId: string,
    orgId?: string
  ): Promise<void> {
    if (!encounterId) {
      this._clearState()
      return
    }

    const normalizedOrgId = orgId ?? null
    const organizationScopeKey = this._currentOrganizationScopeKey()

    if (
      this.$encounterId === encounterId &&
      this.$orgId === normalizedOrgId &&
      this._loadedOrganizationScopeKey === organizationScopeKey &&
      (this.$encounter !== null || this.$ambiguousMatches !== null) &&
      !this.loader.isLoading &&
      !this.loader.isError
    ) {
      return
    }

    const loadRequestId = this._nextLoadRequestId()
    this._loadedOrganizationScopeKey = organizationScopeKey

    this._setEncounterId(encounterId)
    this._setOrgId(normalizedOrgId)
    this._setEncounter(null)
    this._setAmbiguousMatches(null)
    this._setTimeline(null)
    this._setEncounterClaimContractId(null)
    this._setContractName(null)
    this._setEncounterClaimProcedureCodes([])
    this._setLoadErrorReason(null)
    this.loader.setIsLoading(true)
    this.timelineLoader.reset()
    this.encounterClaimLoader.reset()
    this.contractNameLoader.reset()

    try {
      const response =
        await this.environment.encounterV2RestService.getEncounter(
          { encounterId },
          v2ListOrganizationIds(this.rootStore),
          orgId
        )

      if (!this._isLatestLoadRequest(loadRequestId)) {
        return
      }

      // The business id spans multiple organizations — show the disambiguation
      // screen instead of an arbitrary encounter. No tabs/timeline are loaded.
      if (response.matchType === 'ambiguous') {
        this._setAmbiguousMatches(response.matches)
        this.loader.setIsLoading(false)
        return
      }

      const encounter = response
      this._setEncounter(encounter)
      this.loader.setIsLoading(false)

      // Fire timeline load in parallel (non-blocking for the main content),
      // narrowed to the resolved organization so it can't merge another org's
      // services that share this encounter business id.
      this._loadTimeline(encounterId, encounter.organizationId, loadRequestId)

      // Fire the linked claim load in parallel (non-blocking) to resolve the
      // contract ID and procedure codes for the "Allowed Amount" link
      if (encounter.claimId) {
        this._loadEncounterClaim(encounter.claimId, loadRequestId)
      } else {
        this._loadContractName(loadRequestId)
      }
    } catch (error) {
      if (!this._isLatestLoadRequest(loadRequestId)) {
        return
      }

      this._setLoadErrorReason(getNotFoundReason(error) ?? null)
      this.loader.setError(error)
    }
  }

  /**
   * Handles back navigation from encounter details.
   * Encounters are the top-level entity in the hierarchy, so back always
   * returns to the encounters list.
   */
  navigateBack(): void {
    this.ui.navigate({ to: '/claim-flow/2/encounters' })
  }

  /**
   * Computed Properties
   */

  @computed
  get encounter(): EncounterDomain.EncounterGetDetail | null {
    return this.$encounter
  }

  /**
   * Candidate encounters when the requested business id matched more than one
   * organization. Non-empty means the route should render the disambiguation
   * screen instead of the detail tabs.
   */
  @computed
  get ambiguousMatches(): EncounterDomain.EncounterMatchSummary[] {
    return this.$ambiguousMatches ?? []
  }

  @computed
  get isAmbiguous(): boolean {
    return (this.$ambiguousMatches?.length ?? 0) > 0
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
  get activeEncounterId(): string | null {
    return this.$encounterId
  }

  @computed
  get isEncounterLoading(): boolean {
    return this.loader.isLoading
  }

  @computed
  get hasEncounterLoadError(): boolean {
    return this.loader.isError
  }

  @computed
  get encounterDisplayId(): string {
    return this.$encounter?.id ?? this.$encounterId ?? this.t('common.loading')
  }

  @computed
  get breadcrumbDisplayId(): string | undefined {
    return this.$encounter?.id ?? this.$encounterId ?? undefined
  }

  @computed
  get encounterTitle(): string {
    return this.t('routes.claimFlow.2.encounterDetails.utilityBar.title', {
      id: this.encounterDisplayId
    })
  }

  /**
   * Maps encounter denial codes to display items understood by ClaimFlowDenialCodeTagsWithTooltip.
   * The tag colour is derived from the code by DenialCodes; description comes from the API when available.
   */
  @computed
  get detailsTabDenialCodeItems(): CommonDomain.DenialCodeItem[] {
    return this.$encounter?.denialCodeItems ?? []
  }

  /**
   * Gets the policy/plan contract ID for the details tab from the encounter.
   * Used as a fallback when the encounter's linked claim has not yet been
   * resolved via _loadEncounterClaim.
   */
  @computed
  get detailsTabContractPolicyPlanId(): string | null {
    const policyPlanId = this.$encounter?.contractPolicyPlanId
    if (typeof policyPlanId !== 'string' || policyPlanId.trim().length === 0) {
      return null
    }
    return policyPlanId.trim()
  }

  /**
   * Gets the contract ID for linking to contract details.
   *
   * Prefers the contractId resolved from the encounter's linked claim (see
   * _loadEncounterClaim). Falls back to the contractId or policy/plan ID from
   * the encounter while that fetch is in flight, or when the encounter has no
   * linked claim.
   */
  @computed
  get detailsTabContractId(): string | null {
    if (this.$encounterClaimContractId) {
      return this.$encounterClaimContractId
    }

    const contractId =
      this.$encounter?.contractId ?? this.$encounter?.contractPolicyPlanId

    if (typeof contractId !== 'string' || contractId.trim().length === 0) {
      return null
    }

    return contractId.trim()
  }

  /**
   * Gets the resolved human-readable contract name for the details tab.
   *
   * Prefers the name resolved from the True Pay contract details endpoint for
   * the current link target. Falls back to a denormalized encounter contract
   * name when present, and otherwise returns null so the UI can fall back to
   * the contract ID.
   */
  @computed
  get detailsTabContractName(): string | null {
    if (this.$contractName) {
      return this.$contractName
    }

    const encounterContractName = this.$encounter?.contractName

    if (
      typeof encounterContractName !== 'string' ||
      encounterContractName.trim().length === 0
    ) {
      return null
    }

    return encounterContractName.trim()
  }

  /**
   * Gets the procedure codes from the encounter's linked claim, used to filter
   * the True Pay standard charges page linked from "Allowed Amount".
   */
  @computed
  get detailsTabProcedureCodes(): string[] {
    return this.$encounterClaimProcedureCodes
  }

  /**
   * Gets the location for the "Contract" and "Allowed Amount" links to the
   * True Pay standard charges page, scoped to the encounter's contract and
   * procedure codes. Both links share this location so navigating from either
   * one filters the destination grid consistently. Returns null when there is
   * no contract to link to, so the UI can hide the action.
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

  /**
   * Actions
   */

  @action
  private _setEncounterId(encounterId: string | null): void {
    this.$encounterId = encounterId
  }

  @action
  private _setLoadErrorReason(reason: string | null): void {
    this.$loadErrorReason = reason
  }

  @action
  private _setOrgId(orgId: string | null): void {
    this.$orgId = orgId
  }

  @action
  private _setEncounter(
    encounter: EncounterDomain.EncounterGetDetail | null
  ): void {
    this.$encounter = encounter
  }

  @action
  private _setAmbiguousMatches(
    matches: EncounterDomain.EncounterMatchSummary[] | null
  ): void {
    this.$ambiguousMatches = matches
  }

  @action
  private _setTimeline(
    timeline: RecoveryTimelineDomain.RecoveryTimelineResponse | null
  ): void {
    this.$timeline = timeline
  }

  @action
  private _setEncounterClaimContractId(contractId: string | null): void {
    this.$encounterClaimContractId = contractId
  }

  @action
  private _setContractName(contractName: string | null): void {
    this.$contractName = contractName
  }

  @action
  private _setEncounterClaimProcedureCodes(codes: string[]): void {
    this.$encounterClaimProcedureCodes = codes
  }

  @action
  private _clearState(): void {
    this._setEncounterId(null)
    this._setOrgId(null)
    this._setEncounter(null)
    this._setAmbiguousMatches(null)
    this._setTimeline(null)
    this._setEncounterClaimContractId(null)
    this._setContractName(null)
    this._setEncounterClaimProcedureCodes([])
    this.loader.reset()
    this.timelineLoader.reset()
    this.encounterClaimLoader.reset()
    this.contractNameLoader.reset()
  }

  /**
   * Private Methods
   */

  private async _loadTimeline(
    encounterId: string,
    orgId: string | undefined,
    loadRequestId: number
  ): Promise<void> {
    if (!this._isLatestLoadRequest(loadRequestId)) {
      return
    }

    this.timelineLoader.setIsLoading(true)

    try {
      const timeline =
        await this.environment.recoveryTimelineRestService.getEncounterTimeline(
          encounterId,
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

  /**
   * Resolves the encounter's linked claim to find its contract ID and the
   * procedure codes for its services. Powers the "Allowed Amount" link to True
   * Pay standard charges and corrects the "Contract" field's linked ID.
   */
  private async _loadEncounterClaim(
    claimId: string,
    loadRequestId: number
  ): Promise<void> {
    if (!this._isLatestLoadRequest(loadRequestId)) {
      return
    }

    this.encounterClaimLoader.setIsLoading(true)

    try {
      const response = await this.environment.claimsV2RestService.getClaims({
        startRow: 0,
        pageSize: 1,
        selectedFilters: {
          id: [claimId]
        },
        organizationIds: v2ListOrganizationIds(this.rootStore)
      })

      if (!this._isLatestLoadRequest(loadRequestId)) {
        return
      }

      const claimSummary = response.data.find(item => item.claimId === claimId)
      const contractId = claimSummary?.contractId?.trim()
      this._setEncounterClaimContractId(contractId ? contractId : null)
      this._loadContractName(loadRequestId)

      if (!claimSummary?.id) {
        this.encounterClaimLoader.setIsLoading(false)
        return
      }

      const claim = await this.environment.claimsV2RestService.getClaim(
        { id: claimSummary.id },
        v2ListOrganizationIds(this.rootStore)
      )

      if (!this._isLatestLoadRequest(loadRequestId)) {
        return
      }

      const procedureCodes = [
        ...new Set(
          (claim.services ?? [])
            .map(service => service.procedure?.value?.trim())
            .filter((code): code is string => !!code)
        )
      ]

      this._setEncounterClaimProcedureCodes(procedureCodes)
      this.encounterClaimLoader.setIsLoading(false)
    } catch (error) {
      if (!this._isLatestLoadRequest(loadRequestId)) {
        return
      }

      this.encounterClaimLoader.setError(error)
    }
  }

  private _currentOrganizationScopeKey(): string {
    return (v2ListOrganizationIds(this.rootStore) ?? []).join(',')
  }

  /**
   * Loads the human-readable contract name for the current contract link target.
   *
   * The encounter details screen may replace the encounter's raw contract ID
   * with the linked claim's True Pay contract ID. Resolving the label from that
   * same ID keeps the link destination and display text in sync.
   */
  private async _loadContractName(loadRequestId: number): Promise<void> {
    const contractId = this.detailsTabContractId

    if (!contractId || !this._isLatestLoadRequest(loadRequestId)) {
      return
    }

    this.contractNameLoader.setIsLoading(true)

    try {
      const response =
        await this.environment.contractsRestService.getContractDetails({
          id: contractId
        })

      if (!this._isLatestLoadRequest(loadRequestId)) {
        return
      }

      const contract = new ContractEntity(response)

      this._setContractName(contract.contractName)
      this.contractNameLoader.setIsLoading(false)
    } catch (error) {
      if (!this._isLatestLoadRequest(loadRequestId)) {
        return
      }

      this.logger.error(
        'ClaimFlowEncounterDetailsRouteStore: failed to load contract name',
        error
      )

      this.contractNameLoader.setError(error)
    }
  }

  private _nextLoadRequestId(): number {
    this._loadRequestId += 1
    return this._loadRequestId
  }

  private _isLatestLoadRequest(loadRequestId: number): boolean {
    return loadRequestId === this._loadRequestId
  }
}
