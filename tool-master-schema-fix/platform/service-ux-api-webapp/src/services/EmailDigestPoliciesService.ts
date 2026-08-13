import type { z } from 'zod'
import { AkvKey } from '@/library-common-resources/constants'
import { getExceptionMessage } from '@/library-common-resources/errors/exceptions'
import { getEmailDigestPolicyChangeDescription } from '@/library-common-resources/utils/emailDigestPolicyChanges'

import { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import { EmailDigestDomain } from '@/library-common-resources/validators/domains/EmailDigest'
import { PolicybotDomain } from '@/library-common-resources/validators/domains/Policybot'
import { FullDayDateRangeSchema } from '@/library-common-resources/validators/utils/dates'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'

/**
 * Service for managing email digest policy changes
 * Handles extraction, filtering, deduplication, and formatting of policy data
 */
export class EmailDigestPoliciesService extends BaseEnvironment {
  private _policyBotApiKey?: string

  /**
   * Public API Methods
   */

  async getWidgetPoliciesChanges(
    body: EmailDigestDomain.EmailDigestWidgetKeyUpdatesPoliciesChangesRequest
  ): Promise<EmailDigestDomain.EmailDigestWidgetKeyUpdatesPoliciesChangesResponse> {
    const policyBotApiKey = await this._getPolicyBotApiKey()

    if (!policyBotApiKey) {
      this.logger.info({
        message:
          'EmailDigestPoliciesService: skipping PolicyBot key updates policies changes fetch because no PolicyBot API key is available from AKV'
      })

      return this.toEmptyResponse()
    }

    try {
      const policyQueryLimit = 50
      const planIds = await this._resolvePolicyBotPlanIds(
        body.policyBotPlanFilter
      )

      if (body.policyBotPlanFilter && planIds.length === 0) {
        this.logger.info({
          message:
            'EmailDigestPoliciesService: no PolicyBot plans matched the provided filters for key updates policies changes'
        })

        return this.toEmptyResponse()
      }

      // When no explicit plan filter is provided, auto-derive plan IDs from the
      // organization's active TruePay contracts: contracts → payer policybot_id
      // (company UUID) → queryPlans → plan IDs.
      const contractPlanContexts =
        !body.policyBotPlanFilter && body.organizationIds?.length
          ? await this._resolvePlanIdsFromContracts(body.organizationIds)
          : []

      if (
        !body.policyBotPlanFilter &&
        contractPlanContexts.length === 0 &&
        body.organizationIds?.length
      ) {
        this.logger.info({
          message:
            'EmailDigestPoliciesService: no PolicyBot plan IDs resolved from active contracts — falling back to unfiltered policy fetch'
        })
      }

      const allPlanContexts: PolicybotDomain.PolicybotPlanContext[] = [
        ...planIds.map(planId => ({ planId })),
        ...contractPlanContexts
      ]

      const policiesPayloads = await this._fetchPolicyBotPoliciesChanges(
        body.dateRange,
        policyQueryLimit,
        allPlanContexts
      )

      const response = this.buildPoliciesChangesResponse(
        {
          data: policiesPayloads.flatMap(payload => payload.data)
        },
        body.dateRange,
        policyQueryLimit
      )

      return this._addPolicyBotPayerNames(response)
    } catch (error) {
      this.logger.error({
        message:
          'EmailDigestPoliciesService: failed to fetch key updates policies changes from PolicyBot',
        metadata: {
          endpoint: this.appConfig.policyBotPoliciesQueryUrl,
          error: getExceptionMessage(error)
        }
      })
    }

    return this.toEmptyResponse()
  }

  /**
   * Builds the final widget response from the raw PolicyBot payload and request date range.
   */

  buildPoliciesChangesResponse(
    payload: unknown,
    dateRange: EmailDigestDomain.EmailDigestWidgetKeyUpdatesPoliciesChangesRequest['dateRange'],
    policyLimit?: number
  ): EmailDigestDomain.EmailDigestWidgetKeyUpdatesPoliciesChangesResponse {
    const fullDayDateRange = FullDayDateRangeSchema.parse(dateRange)
    const rangeStartMs = Date.parse(fullDayDateRange.start)
    const rangeEndMs = Date.parse(fullDayDateRange.end)

    const policies = this.extractPoliciesFromResponse(payload)
    const policyChanges = this.transformPolicies(
      policies,
      rangeStartMs,
      rangeEndMs
    )
    const sortedPolicyChanges = this._sortByRecency(policyChanges)
    const displayedPolicyChanges =
      policyLimit == null
        ? sortedPolicyChanges
        : sortedPolicyChanges.slice(0, policyLimit)

    if (displayedPolicyChanges.length === 0) {
      return this.toEmptyResponse()
    }

    const { newCount, updatedCount } = this.calculateCounts(
      displayedPolicyChanges
    )

    return EmailDigestDomain.validators.EmailDigestWidgetKeyUpdatesPoliciesChangesResponseSchema.parse(
      {
        data: {
          total_new_changes: displayedPolicyChanges.length,
          new_policies_count: newCount,
          policies_updated_count: updatedCount,
          policies: this.toResponseFormat(displayedPolicyChanges)
        }
      }
    )
  }

  /**
   * Extracts and validates the policies array from the PolicyBot API response.
   */
  extractPoliciesFromResponse(
    payload: unknown
  ): Array<Record<string, unknown>> {
    const result =
      PolicybotDomain.validators.PolicybotResponseSchema.safeParse(payload)

    if (!result.success) {
      return []
    }

    return result.data.data
  }

  /**
   * Transforms raw policies into internal policy change records for further processing.
   */
  transformPolicies(
    policies: Array<Record<string, unknown>>,
    rangeStartMs: number,
    rangeEndMs: number
  ): EmailDigestDomain.PolicyChange[] {
    const policyChanges: EmailDigestDomain.PolicyChange[] = []

    for (const policy of policies) {
      const policyName = this._getPolicyName(policy)
      const policyEffectiveDate = this._getPolicyEffectiveDate(policy)
      const policyUpdatedAt = this._getPolicyUpdatedAt(policy)
      const payerName = this._getPolicyPayerName(policy)
      const planName = this._getPolicyPlanName(policy)
      const description = getEmailDigestPolicyChangeDescription({
        description: policy.description,
        summary: policy.summary,
        planName
      })

      if (!policyName) {
        continue
      }

      const effectiveEpoch = this._toEpochMs(policyEffectiveDate)
      const updatedEpoch = this._toEpochMs(policyUpdatedAt)

      const isNew = this._isEpochInRange(
        effectiveEpoch,
        rangeStartMs,
        rangeEndMs
      )
      const isUpdated = this._isEpochInRange(
        updatedEpoch,
        rangeStartMs,
        rangeEndMs
      )

      if (!isNew && !isUpdated) {
        continue
      }

      const policyId = this._toPolicyId(
        policy.policy_id,
        policy.plan_policy_id,
        policy.id
      )

      if (policyId == null) {
        this.logger.warn({
          message:
            'EmailDigestPoliciesService: skipping PolicyBot policy without explicit ID',
          metadata: {
            policyName,
            policy_id: policy.policy_id,
            plan_policy_id: policy.plan_policy_id,
            id: policy.id
          }
        })
        continue
      }

      const changeType: 'new' | 'update' = isNew ? 'new' : 'update'
      const sortEpoch =
        updatedEpoch || effectiveEpoch || Number.MIN_SAFE_INTEGER

      policyChanges.push({
        type: changeType,
        name: policyName,
        description,
        policy_id: policyId,
        ...(payerName ? { payer_name: payerName } : {}),
        plan_name: planName,
        date_effective: policyEffectiveDate,
        updated_at: policyUpdatedAt,
        file_url: this._getPolicyFileUrl(policy),
        sortEpoch
      })
    }

    return policyChanges
  }

  /**
   * Converts internal policy changes into the API response shape.
   */
  toResponseFormat(
    policyChanges: EmailDigestDomain.PolicyChange[]
  ): EmailDigestDomain.PolicyChangeResponse[] {
    return policyChanges.map(({ sortEpoch, ...rest }) => rest)
  }

  /**
   * Calculates counts for new and updated policies.
   */
  calculateCounts(policyChanges: EmailDigestDomain.PolicyChange[]): {
    newCount: number
    updatedCount: number
  } {
    return {
      newCount: policyChanges.filter(p => p.type === 'new').length,
      updatedCount: policyChanges.filter(p => p.type === 'update').length
    }
  }

  /**
   * Returns the empty response shape used when no policy changes are available.
   */
  toEmptyResponse(): EmailDigestDomain.EmailDigestWidgetKeyUpdatesPoliciesChangesResponse {
    return EmailDigestDomain.validators.EmailDigestWidgetKeyUpdatesPoliciesChangesResponseSchema.parse(
      {
        data: null
      }
    )
  }

  /**
   * Private Implementation
   */

  /**
   * Returns the trimmed string value when non-empty, otherwise undefined.
   */
  private _toNonEmptyString(value: unknown): string | undefined {
    return typeof value === 'string' && value.trim().length > 0
      ? value.trim()
      : undefined
  }

  /**
   * Extracts the best available policy title across known payload variants.
   */
  private _getPolicyName(policy: Record<string, unknown>): string | undefined {
    return (
      this._toNonEmptyString(policy.name) ??
      this._toNonEmptyString(policy.policy_name) ??
      this._toNonEmptyString(policy.title)
    )
  }

  /**
   * Extracts the best available PolicyBot plan name across known payload variants.
   */
  private _getPolicyPlanName(
    policy: Record<string, unknown>
  ): string | undefined {
    const topLevelPlanName = this._toNonEmptyString(policy.plan_name)

    if (topLevelPlanName) {
      return topLevelPlanName
    }

    const plan = policy.plan

    if (typeof plan === 'string') {
      return this._toNonEmptyString(plan)
    }

    if (!plan || typeof plan !== 'object') {
      return undefined
    }

    return (
      this._toNonEmptyString('name' in plan ? plan.name : undefined) ??
      this._toNonEmptyString('plan_name' in plan ? plan.plan_name : undefined)
    )
  }

  /* Extracts the payer/company name without conflating it with the plan name. */
  private _getPolicyPayerName(
    policy: Record<string, unknown>
  ): string | undefined {
    const topLevelPayerName =
      this._toNonEmptyString(policy.payer_name) ??
      this._toNonEmptyString(policy.company_name)

    if (topLevelPayerName) {
      return topLevelPayerName
    }

    const plan = policy.plan

    if (!plan || typeof plan !== 'object') {
      return undefined
    }

    return (
      this._toNonEmptyString(
        'payer_name' in plan ? plan.payer_name : undefined
      ) ??
      this._toNonEmptyString(
        'company_name' in plan ? plan.company_name : undefined
      )
    )
  }

  /**
   * Adds PolicyBot company names to policies that only include a plan name.
   */
  private async _addPolicyBotPayerNames(
    response: EmailDigestDomain.EmailDigestWidgetKeyUpdatesPoliciesChangesResponse
  ): Promise<EmailDigestDomain.EmailDigestWidgetKeyUpdatesPoliciesChangesResponse> {
    const data = response.data

    if (
      !data ||
      !data.policies.some(
        policy => !policy.payer_name && policy.plan_name?.trim()
      )
    ) {
      return response
    }

    const policies = data.policies
    const payerNamesByPlanName = await this._getPolicyBotPayerNamesByPlanName(
      policies.flatMap(policy => (policy.plan_name ? [policy.plan_name] : []))
    )

    if (payerNamesByPlanName.size === 0) {
      return response
    }

    return {
      data: {
        ...data,
        policies: policies.map(policy => {
          if (policy.payer_name || !policy.plan_name) {
            return policy
          }

          const payerName = payerNamesByPlanName.get(
            this._normalizePolicyBotName(policy.plan_name)
          )

          return payerName ? { ...policy, payer_name: payerName } : policy
        })
      }
    }
  }

  /**
   * Resolves unambiguous plan-name to company-name mappings from PolicyBot.
   */
  private async _getPolicyBotPayerNamesByPlanName(
    planNames: string[]
  ): Promise<Map<string, string>> {
    const requestedPlanNames = new Set(
      this._toUniqueStrings(planNames).map(name =>
        this._normalizePolicyBotName(name)
      )
    )

    if (requestedPlanNames.size === 0) {
      return new Map()
    }

    try {
      const plans = await this._fetchAllPolicyBotPlans()

      if (!plans) {
        return new Map()
      }

      const requestedCompanyIds = new Set(
        plans.flatMap(plan => {
          const normalizedPlanName = plan.name
            ? this._normalizePolicyBotName(plan.name)
            : undefined

          return normalizedPlanName &&
            requestedPlanNames.has(normalizedPlanName) &&
            plan.company_id
            ? [plan.company_id]
            : []
        })
      )
      const companies = await this._fetchPolicyBotCompanies(requestedCompanyIds)

      if (!companies) {
        return new Map()
      }

      const companyNamesById = new Map(
        companies.map(company => [company.id, company.name])
      )
      const payerNamesByPlanName = new Map<string, Set<string>>()

      for (const plan of plans) {
        const normalizedPlanName = plan.name
          ? this._normalizePolicyBotName(plan.name)
          : undefined
        const payerName = plan.company_id
          ? companyNamesById.get(plan.company_id)
          : undefined

        if (
          !normalizedPlanName ||
          !requestedPlanNames.has(normalizedPlanName) ||
          !payerName
        ) {
          continue
        }

        const payerNames =
          payerNamesByPlanName.get(normalizedPlanName) ?? new Set<string>()
        payerNames.add(payerName)
        payerNamesByPlanName.set(normalizedPlanName, payerNames)
      }

      const unambiguousPayerNames = new Map<string, string>()

      for (const [planName, payerNames] of payerNamesByPlanName) {
        const [payerName] = payerNames

        if (payerNames.size === 1 && payerName) {
          unambiguousPayerNames.set(planName, payerName)
        }
      }

      return unambiguousPayerNames
    } catch (error) {
      this.logger.warn({
        message:
          'EmailDigestPoliciesService: failed to resolve payer names from PolicyBot plan/company catalogs',
        metadata: {
          error: getExceptionMessage(error)
        }
      })
      return new Map()
    }
  }

  /**
   * Extracts the best available policy effective date across known payload variants.
   */
  private _getPolicyEffectiveDate(
    policy: Record<string, unknown>
  ): string | undefined {
    return (
      this._toNonEmptyString(policy.date_effective) ??
      this._toNonEmptyString(policy.effective_date) ??
      this._toNonEmptyString(policy.date_active)
    )
  }

  /**
   * Extracts the best available policy updated timestamp across known payload variants.
   */
  private _getPolicyUpdatedAt(
    policy: Record<string, unknown>
  ): string | undefined {
    return (
      this._toNonEmptyString(policy.updated_at) ??
      this._toNonEmptyString(policy.last_updated) ??
      this._toNonEmptyString(policy.modified_at) ??
      this._toNonEmptyString(policy.date_updated)
    )
  }

  /**
   * Extracts the best available policy file/view URL across known payload variants.
   */
  private _getPolicyFileUrl(
    policy: Record<string, unknown>
  ): string | undefined {
    return (
      this._toNonEmptyString(policy.file_url) ??
      this._toNonEmptyString(policy.policy_url) ??
      this._toNonEmptyString(policy.document_url) ??
      this._toNonEmptyString(policy.url)
    )
  }

  /**
   * Parses a string-like date value into an epoch value when possible.
   */
  private _toEpochMs(value: unknown): number | undefined {
    const dateString = this._toNonEmptyString(value)

    if (!dateString) {
      return undefined
    }

    const epochMs = Date.parse(dateString)
    return Number.isFinite(epochMs) ? epochMs : undefined
  }

  /**
   * Returns true when epochMs falls within [rangeStartMs, rangeEndMs] inclusive.
   */
  private _isEpochInRange(
    epochMs: number | undefined,
    rangeStartMs: number,
    rangeEndMs: number
  ): boolean {
    return epochMs != null && epochMs >= rangeStartMs && epochMs <= rangeEndMs
  }

  private _normalizePolicyBotName(value: string): string {
    return value.trim().toLowerCase()
  }

  /**
   * Sorts policy changes by most recent change (sortEpoch descending).
   */
  private _sortByRecency(
    policyChanges: EmailDigestDomain.PolicyChange[]
  ): EmailDigestDomain.PolicyChange[] {
    return policyChanges.sort((a, b) => b.sortEpoch - a.sortEpoch)
  }

  /**
   * Selects the first explicit numeric policy identifier from PolicyBot fields.
   */
  private _toPolicyId(...candidates: unknown[]): number | undefined {
    for (const candidate of candidates) {
      if (typeof candidate === 'number' && Number.isInteger(candidate)) {
        return candidate
      }

      if (typeof candidate === 'string' && candidate.trim()) {
        const numericCandidate = candidate.trim().match(/\d+/)?.[0]

        if (!numericCandidate) {
          continue
        }

        const parsed = Number.parseInt(numericCandidate, 10)
        if (Number.isInteger(parsed)) {
          return parsed
        }
      }
    }

    return undefined
  }

  /**
   * Builds the request headers required for all PolicyBot API calls.
   */
  private _getPolicyBotRequestHeaders(): Record<string, string> {
    if (!this._policyBotApiKey) {
      throw new Error('PolicyBot API key has not been initialized')
    }

    return {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'Api-Key': this._policyBotApiKey
    }
  }

  /**
   * Resolves the PolicyBot API key from AKV.
   */
  private async _getPolicyBotApiKey(): Promise<string> {
    if (this._policyBotApiKey) {
      return this._policyBotApiKey
    }

    try {
      const response = await this.environment.dataService.getKeyValue(
        AkvKey.PolicyBotApiKey,
        'email-digest-policies',
        'system'
      )

      const policyBotApiKey = response.value.trim()

      if (policyBotApiKey) {
        this._policyBotApiKey = policyBotApiKey
        return policyBotApiKey
      }
    } catch (error) {
      this.logger.warn({
        message:
          'EmailDigestPoliciesService: failed to retrieve PolicyBot API key from AKV',
        metadata: {
          key: AkvKey.PolicyBotApiKey,
          error: getExceptionMessage(error)
        }
      })
    }

    return ''
  }

  /**
   * Resolves explicit PolicyBot plan IDs from a plan filter, optionally
   * intersecting direct plan IDs with those matched by name/state/line-of-business.
   */
  private async _resolvePolicyBotPlanIds(
    planFilter:
      | EmailDigestDomain.EmailDigestWidgetKeyUpdatesPoliciesChangesRequest['policyBotPlanFilter']
      | undefined
  ): Promise<string[]> {
    if (!planFilter) {
      return []
    }

    const directPlanIds = this._toUniqueStrings(planFilter.planIds)

    if (
      !planFilter.planName &&
      !planFilter.states?.length &&
      !planFilter.linesOfBusiness?.length
    ) {
      return directPlanIds
    }

    const queryParams = new URLSearchParams()

    if (planFilter.planName) {
      queryParams.set('plan_name', planFilter.planName)
    }

    for (const state of this._toUniqueStrings(planFilter.states)) {
      queryParams.append('states', state)
    }

    for (const lineOfBusiness of this._toUniqueStrings(
      planFilter.linesOfBusiness
    )) {
      queryParams.append('lines_of_business', lineOfBusiness)
    }

    const fetchedPlans = await this._fetchAllPolicyBotPlans(queryParams)

    if (!fetchedPlans) {
      return directPlanIds
    }

    const fetchedPlanIds = this._toUniqueStrings(
      fetchedPlans.map(plan => plan.id)
    )

    if (directPlanIds.length === 0) {
      return fetchedPlanIds
    }

    const fetchedPlanIdsSet = new Set(fetchedPlanIds)
    return directPlanIds.filter(planId => fetchedPlanIdsSet.has(planId))
  }

  /**
   * Fetches policy changes from PolicyBot for each plan ID, or once without
   * a plan filter when no plan IDs are provided.
   */
  private async _fetchPolicyBotPoliciesChanges(
    dateRange: EmailDigestDomain.EmailDigestWidgetKeyUpdatesPoliciesChangesRequest['dateRange'],
    policyQueryLimit: number,
    planContexts: PolicybotDomain.PolicybotPlanContext[]
  ): Promise<Array<{ data: Array<Record<string, unknown>> }>> {
    if (planContexts.length === 0) {
      return [
        await this._fetchPolicyBotPoliciesPayload(dateRange, policyQueryLimit)
      ]
    }

    return Promise.all(
      planContexts.map(({ planId }) =>
        this._fetchPolicyBotPoliciesPayload(dateRange, policyQueryLimit, planId)
      )
    )
  }

  /**
   * Executes a single PolicyBot policies query for the given date range and
   * optional plan ID, returning the raw data array.
   */
  private async _fetchPolicyBotPoliciesPayload(
    dateRange: EmailDigestDomain.EmailDigestWidgetKeyUpdatesPoliciesChangesRequest['dateRange'],
    policyQueryLimit: number,
    planId?: string
  ): Promise<{ data: Array<Record<string, unknown>> }> {
    const queryParams = new URLSearchParams({
      updated_at_min: dateRange.start,
      updated_at_max: dateRange.end,
      skip: '0',
      limit: String(policyQueryLimit)
    })

    if (planId) {
      queryParams.set('plan_id', planId)
    }

    const policiesResponse = await this.environment.fetchClient.post(
      `${this.appConfig.policyBotPoliciesQueryUrl}?${queryParams.toString()}`,
      JSON.stringify({}),
      {
        headers: this._getPolicyBotRequestHeaders()
      }
    )

    const policies = policiesResponse.data as { data?: unknown }

    return {
      data: Array.isArray(policies?.data)
        ? (policies.data as Array<Record<string, unknown>>)
        : []
    }
  }

  /**
   * Derives PolicyBot plan IDs for policy scoping by resolving the org's active
   * TruePay contracts → payer policybot_id (company UUID) → queryPlans.
   */
  private async _resolvePlanIdsFromContracts(
    organizationIds: string[]
  ): Promise<PolicybotDomain.PolicybotPlanContext[]> {
    const { companies, states } =
      await this._resolveCompanyIdsAndStatesFromContracts(organizationIds)

    if (companies.length === 0) {
      return []
    }

    try {
      const queryParams = new URLSearchParams()

      for (const state of states) {
        queryParams.append('states', state)
      }

      const plans = await this._fetchAllPolicyBotPlans(queryParams)

      if (!plans) {
        return []
      }

      const companyIds = new Set(companies.map(company => company.companyId))

      return this._toUniqueStrings(
        plans
          .filter(plan => plan.company_id && companyIds.has(plan.company_id))
          .map(plan => plan.id)
      ).map(planId => ({ planId }))
    } catch (error) {
      this.logger.warn({
        message:
          'EmailDigestPoliciesService: failed to query PolicyBot plans for contract companies',
        metadata: {
          error: getExceptionMessage(error)
        }
      })
      return []
    }
  }

  /**
   * Fetches and validates every PolicyBot plan catalog page.
   */
  private async _fetchAllPolicyBotPlans(
    baseQueryParams = new URLSearchParams()
  ): Promise<PolicybotDomain.PolicybotPlanResponse['data'] | undefined> {
    const pageSize = 1000
    const plansById = new Map<
      string,
      PolicybotDomain.PolicybotPlanResponse['data'][number]
    >()

    for (let skip = 0; ; skip += pageSize) {
      const queryParams = new URLSearchParams(baseQueryParams)
      queryParams.set('skip', String(skip))
      queryParams.set('limit', String(pageSize))

      const response = await this.environment.fetchClient.get(
        `${this.appConfig.policyBotPlansQueryUrl}?${queryParams.toString()}`,
        { headers: this._getPolicyBotRequestHeaders() }
      )
      const parsed =
        PolicybotDomain.validators.PolicybotPlanResponseSchema.safeParse(
          response.data
        )

      if (!parsed.success) {
        this.logger.warn({
          message:
            'EmailDigestPoliciesService: failed to parse PolicyBot plan catalog page',
          metadata: {
            skip,
            error: parsed.error.message
          }
        })
        return undefined
      }

      const previousPlanCount = plansById.size

      for (const plan of parsed.data.data) {
        plansById.set(plan.id, plan)
      }

      if (
        parsed.data.data.length < pageSize ||
        plansById.size === previousPlanCount
      ) {
        return [...plansById.values()]
      }
    }
  }

  /**
   * Fetches PolicyBot company pages until every requested company is found or
   * the catalog is exhausted.
   */
  private async _fetchPolicyBotCompanies(
    requestedCompanyIds: Set<string>
  ): Promise<PolicybotDomain.PolicybotCompanyResponse['data'] | undefined> {
    if (requestedCompanyIds.size === 0) {
      return []
    }

    const pageSize = 1000
    const companiesById = new Map<
      string,
      PolicybotDomain.PolicybotCompanyResponse['data'][number]
    >()
    const seenCompanyIds = new Set<string>()

    for (let skip = 0; ; skip += pageSize) {
      const queryParams = new URLSearchParams({
        skip: String(skip),
        limit: String(pageSize)
      })
      const response = await this.environment.fetchClient.get(
        `${this.appConfig.policyBotCompaniesQueryUrl}?${queryParams.toString()}`,
        { headers: this._getPolicyBotRequestHeaders() }
      )
      const parsed =
        PolicybotDomain.validators.PolicybotCompanyResponseSchema.safeParse(
          response.data
        )

      if (!parsed.success) {
        this.logger.warn({
          message:
            'EmailDigestPoliciesService: failed to parse PolicyBot company catalog page',
          metadata: {
            skip,
            error: parsed.error.message
          }
        })
        return undefined
      }

      const previousSeenCompanyCount = seenCompanyIds.size

      for (const company of parsed.data.data) {
        seenCompanyIds.add(company.id)

        if (requestedCompanyIds.has(company.id)) {
          companiesById.set(company.id, company)
        }
      }

      if (
        companiesById.size === requestedCompanyIds.size ||
        parsed.data.data.length < pageSize ||
        seenCompanyIds.size === previousSeenCompanyCount
      ) {
        return [...companiesById.values()]
      }
    }
  }

  /**
   * Derives PolicyBot company_ids by querying active TruePay contracts for the
   * given organizations, then resolving each payer's policybot_id.
   */
  private async _resolveCompanyIdsAndStatesFromContracts(
    organizationIds: string[]
  ): Promise<{
    companies: PolicybotDomain.PolicybotCompanyContext[]
    states: string[]
  }> {
    if (organizationIds.length === 0) {
      return { companies: [], states: [] }
    }

    try {
      const contractsIndex =
        this.appConfigEntity.getEsIndex('truepay_contracts')

      const contractsQuery = {
        query: {
          bool: {
            filter: [
              { terms: { organization_ids: organizationIds } },
              { term: { status: 'active' } }
            ]
          }
        },
        _source: ['payer_id', 'cms.license_information.state'],
        size: 1000
      }

      const contractsResult =
        await this.environment.dataService.searchRawDocuments(
          contractsIndex,
          contractsQuery,
          'email-digest-policies',
          'system'
        )

      const parsedContracts =
        CommonDomain.validators.EsSearchResultsSchema.safeParse(contractsResult)

      if (!parsedContracts.success) {
        this.logger.warn({
          message:
            'EmailDigestPoliciesService: failed to parse contracts response while resolving company IDs',
          metadata: { error: parsedContracts.error.message }
        })
        return { companies: [], states: [] }
      }

      const parsedContractSources = parsedContracts.data.hits.hits
        .map(hit =>
          PolicybotDomain.validators.ContractHitSourceSchema.safeParse(
            hit._source
          )
        )
        .filter(
          (
            result
          ): result is z.ZodSafeParseSuccess<
            z.infer<typeof PolicybotDomain.validators.ContractHitSourceSchema>
          > => result.success
        )

        .map(result => result.data)

      const payerIds = this._toUniqueStrings(
        parsedContractSources.map(contract => contract.payer_id)
      )

      const states = this._toUniqueStrings(
        parsedContractSources.map(
          contract => contract.cms?.license_information?.state
        )
      )

      if (payerIds.length === 0) {
        return { companies: [], states }
      }

      const companies = await this._resolveCompaniesFromPayerIds(payerIds)
      return { companies, states }
    } catch (error) {
      this.logger.warn({
        message:
          'EmailDigestPoliciesService: failed to resolve company IDs and states from contracts',
        metadata: {
          error: getExceptionMessage(error)
        }
      })
      return { companies: [], states: [] }
    }
  }

  /**
   * Resolves PolicyBot company IDs from TruePay payer records.
   * Falls back to a payer-name lookup when policybot_id is not populated.
   */
  private async _resolveCompaniesFromPayerIds(
    payerIds: string[]
  ): Promise<PolicybotDomain.PolicybotCompanyContext[]> {
    try {
      const payersIndex = this.appConfigEntity.getEsIndex('truepay_payers')

      const payersQuery = {
        query: {
          ids: { values: payerIds }
        },
        _source: ['policybot_id', 'payer_name'],
        size: payerIds.length
      }

      const payersResult =
        await this.environment.dataService.searchRawDocuments(
          payersIndex,
          payersQuery,
          'email-digest-policies',
          'system'
        )

      const parsedPayers =
        CommonDomain.validators.EsSearchResultsSchema.safeParse(payersResult)

      if (!parsedPayers.success) {
        this.logger.warn({
          message:
            'EmailDigestPoliciesService: failed to parse payers response while resolving company IDs',
          metadata: { error: parsedPayers.error.message }
        })
        return []
      }

      // For payers with policybot_id set, use it directly.
      // For payers without policybot_id, fall back to querying PolicyBot by payer_name.
      const companyIdResults = await Promise.all(
        parsedPayers.data.hits.hits.map(async hit => {
          const source =
            PolicybotDomain.validators.PayerHitSourceSchema.safeParse(
              hit._source
            )

          if (!source.success) {
            return undefined
          }

          if (source.data.policybot_id) {
            return {
              companyId: source.data.policybot_id
            }
          }

          const payerName = source.data.payer_name

          if (!payerName) {
            return undefined
          }

          const companyId =
            await this._lookupPolicyBotCompanyIdByName(payerName)

          return companyId ? { companyId } : undefined
        })
      )

      const uniqueCompanies = new Map<
        string,
        PolicybotDomain.PolicybotCompanyContext
      >()

      for (const company of companyIdResults) {
        if (company && !uniqueCompanies.has(company.companyId)) {
          uniqueCompanies.set(company.companyId, company)
        }
      }

      return [...uniqueCompanies.values()]
    } catch (error) {
      this.logger.warn({
        message:
          'EmailDigestPoliciesService: failed to resolve company IDs from payer IDs',
        metadata: {
          error: getExceptionMessage(error)
        }
      })
      return []
    }
  }

  /**
   * Queries PolicyBot's queryPlans endpoint by payer name to resolve the
   * company_id (policybot_id) for payers that lack one in our database.
   * Returns the company_id from the first matching plan, or undefined if none found.
   */
  private async _lookupPolicyBotCompanyIdByName(
    payerName: string
  ): Promise<string | undefined> {
    try {
      const queryParams = new URLSearchParams({
        plan_name: payerName,
        skip: '0',
        limit: '1'
      })

      const response = await this.environment.fetchClient.get(
        `${this.appConfig.policyBotPlansQueryUrl}?${queryParams.toString()}`,
        { headers: this._getPolicyBotRequestHeaders() }
      )

      const parsed =
        PolicybotDomain.validators.PolicybotPlanResponseSchema.safeParse(
          response.data
        )

      if (!parsed.success || parsed.data.data.length === 0) {
        this.logger.warn({
          message:
            'EmailDigestPoliciesService: no PolicyBot plans found by payer name — policybot_id could not be resolved',
          metadata: { payerName }
        })
        return undefined
      }

      const companyId = parsed.data.data[0].company_id
      if (!companyId) {
        this.logger.warn({
          message:
            'EmailDigestPoliciesService: PolicyBot plan found by name but company_id is missing',
          metadata: { payerName }
        })
        return undefined
      }

      return companyId
    } catch (error) {
      this.logger.warn({
        message:
          'EmailDigestPoliciesService: failed to look up PolicyBot company ID by payer name',
        metadata: {
          payerName,
          error: getExceptionMessage(error)
        }
      })
      return undefined
    }
  }

  /**
   * Deduplicates, trims, and filters non-empty strings from the input array.
   */
  private _toUniqueStrings(
    values: Array<string | undefined> | undefined
  ): string[] {
    if (!values) {
      return []
    }

    return [
      ...new Set(
        values
          .filter((value): value is string => typeof value === 'string')
          .map(value => value.trim())
          .filter(Boolean)
      )
    ]
  }
}
