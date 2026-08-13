import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ClaimDomain } from '@/library-common-resources/validators/domains/Claim'
import type { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import type { ServiceDomain } from '@/library-common-resources/validators/domains/Service'
import { dateFormatter } from '@/src/libs/helpers/dates'
import { createTestContext } from '@/src/test/createTestContext'
import { ClaimFlowClaimDetailsRouteStore } from './ClaimFlowClaimDetailsRouteStore'

function createContractDetails(
  overrides?: Partial<ContractDomain.Contract>
): ContractDomain.ContractDetailsGetResponse {
  return ContractDomain.validators.ContractDetailsGetResponseSchema.parse({
    id: 'contract-7',
    contract_name: 'Aetna PPO Network 2026',
    payer_id: 'payer-1',
    effective_date_start: '2026-01-01T00:00:00.000Z',
    effective_date_end: '2026-12-31T00:00:00.000Z',
    status: 'active',
    ...overrides
  })
}

function createClaimDetail(
  claimId: string,
  overrides?: Partial<ClaimDomain.ClaimDetail>
): ClaimDomain.ClaimDetail {
  return {
    organization_id: 'org-1',
    id: claimId,
    encounter: {
      id: 'enc-1',
      checkin: '2026-04-01T08:00:00.000Z',
      checkout: '2026-04-01T09:00:00.000Z'
    },
    provider: {
      firstname: 'John',
      lastname: 'Smith',
      npi: '1234567890'
    },
    summary: 'Claim summary',
    status: 'in_progress',
    patient: {
      id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
      firstname: 'Jane',
      lastname: 'Doe'
    },
    payer: {
      id: 'payer-1',
      name: 'Aetna'
    },
    created_at: '2026-04-01T08:00:00.000Z',
    updated_at: '2026-04-01T09:00:00.000Z',
    source_modified_at: '2026-04-01T09:00:00.000Z',
    recommendation: {
      created_at: '2026-04-01T09:00:00.000Z',
      confidence_score: 0.7,
      summary: 'Appeal recommended',
      x12_837: 'x12-payload'
    },
    has837: true,
    services: [
      {
        id: 'SVC-001',
        dates: {
          start: '2026-04-01T08:00:00.000Z',
          end: '2026-04-01T09:00:00.000Z'
        },
        procedure: {
          value: '99213',
          type: 'CPT',
          description: 'Office visit'
        },
        payment: {
          billed_amount: 100,
          denied_amount: 10,
          allowed_amount: 90,
          paid_amount: 80,
          potential_amount: 20
        },
        adjustments: [
          {
            nature: 'denial',
            type: 'payment',
            created_at: '2026-04-01T09:00:00.000Z',
            amount: 10,
            carc_code: 'CO16',
            rarc_code: 'M51',
            description: 'Missing authorization'
          }
        ],
        diagnosis: []
      }
    ],
    ...overrides
  }
}

function createApprovedClaimDetail(claimId: string): ClaimDomain.ClaimDetail {
  const claimDetail = createClaimDetail(claimId)
  const primaryService = claimDetail.services?.[0]

  if (!primaryService) {
    throw new Error('Expected primary service fixture')
  }

  primaryService.payment = {
    ...primaryService.payment,
    denied_amount: 0
  }
  primaryService.adjustments = []

  if (claimDetail.recommendation) {
    claimDetail.recommendation.summary = ''
    claimDetail.recommendation.analysis = {
      instructions: '',
      rationale: ''
    }
  }

  return claimDetail
}

function createPaidInFullClaimDetail(claimId: string): ClaimDomain.ClaimDetail {
  const claimDetail = createApprovedClaimDetail(claimId)
  const primaryService = claimDetail.services?.[0]

  if (!primaryService) {
    throw new Error('Expected primary service fixture')
  }

  primaryService.payment = {
    ...primaryService.payment,
    paid_amount: primaryService.payment.billed_amount,
    allowed_amount: primaryService.payment.billed_amount,
    potential_amount: 0
  }

  return claimDetail
}

function createDeniedButPaidInFullClaimDetail(
  claimId: string
): ClaimDomain.ClaimDetail {
  const claimDetail = createClaimDetail(claimId)
  const primaryService = claimDetail.services?.[0]

  if (!primaryService) {
    throw new Error('Expected primary service fixture')
  }

  primaryService.payment = {
    ...primaryService.payment,
    paid_amount: primaryService.payment.billed_amount,
    allowed_amount: primaryService.payment.billed_amount,
    potential_amount: 0
  }

  return claimDetail
}

type ClaimServiceRecommendation = NonNullable<
  NonNullable<ClaimDomain.ClaimDetail['services']>[number]['recommendation']
>

function createServiceRecommendation(
  overrides?: Partial<ClaimServiceRecommendation>
): ClaimServiceRecommendation {
  return {
    created_at: '2026-04-01T09:00:00.000Z',
    payment: {
      billed_amount: 100,
      denied_amount: 10,
      allowed_amount: 90,
      paid_amount: 80,
      potential_amount: 20
    },
    summary: 'Review denial details and choose a remediation path.',
    ...overrides
  }
}

describe('ClaimFlowClaimDetailsRouteStore', () => {
  const testContext = createTestContext()

  /**
   * Build the claim-scoped services response the details store's Services tab
   * consumes from `/beta/claims/{id}/services` — the same list-item shape the
   * ClaimFlow v2 services grid renders. Only the fields the details store
   * reads are meaningful; the rest fill schema shape.
   */
  function buildClaimServicesResponse(
    rows: Array<{
      id: string
      procedureCode?: string
      description?: string
      deniedAmount?: number | null
      paidAmount?: number | null
      allowedAmount?: number | null
      denialCodeItems?: CommonDomain.DenialCodeItem[]
    }>
  ): ServiceDomain.ServiceGetListResponse {
    return {
      data: rows.map(row => ({
        id: row.id,
        claimId: 'CLM-001',
        description: row.description ?? '',
        procedureCode: row.procedureCode ?? '',
        procedureType: '',
        denialCodeItems: row.denialCodeItems ?? [],
        billedAmount: null,
        paidAmount: row.paidAmount ?? null,
        deniedAmount: row.deniedAmount ?? null,
        allowedAmount: row.allowedAmount ?? null,
        potentialAmount: null,
        appealStatus: 'created',
        patientId: 'PAT-001',
        patientName: 'Jane',
        payer: { id: 'payer-1', name: 'Aetna' }
      })),
      metadata: {
        pagination: {
          type: 'offset',
          page: 1,
          size: rows.length,
          total: rows.length,
          totalPages: 1,
          hasMore: false
        },
        sort: [],
        filter: []
      }
    }
  }

  beforeEach(() => {
    testContext.restoreAll()
    vi.useRealTimers()
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-04-15T12:00:00.000Z'))
  })

  afterEach(() => {
    vi.clearAllTimers()
    vi.useRealTimers()
    vi.setSystemTime(new Date('2025-04-17T12:00:00Z'))
  })

  it('navigates to the parent encounter when the encounter ID is known', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimDetailsRouteStore(rootStore)

    const routeClaimId = 'claim-doc-001'
    const displayClaimId = 'CLM-001'

    environment.spies.claimsV2RestService
      .spyFor('getClaim')
      .mockResolvedValue(createClaimDetail(displayClaimId))

    environment.spies.contractsRestService
      .spyFor('getContractDetails')
      .mockResolvedValue(createContractDetails())

    await store.loadClaimDetails(routeClaimId)

    const navigateSpy = environment.spies.router.spyFor('navigate')

    store.navigateBack()

    expect(navigateSpy).toHaveBeenCalledWith({
      to: '/claim-flow/2/encounters/$encounterId/details',
      params: { encounterId: 'enc-1' },
      search: { orgId: 'org-1' }
    })
  })

  it('falls back to the claims list when the encounter ID is not yet available', () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimDetailsRouteStore(rootStore)

    const navigateSpy = environment.spies.router.spyFor('navigate')

    store.navigateBack()

    expect(navigateSpy).toHaveBeenCalledWith({
      to: '/claim-flow/2/claims'
    })
  })

  it('loads claim details and skips duplicate reloads for the same claim', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimDetailsRouteStore(rootStore)

    const routeClaimId = 'claim-doc-001'
    const displayClaimId = 'CLM-001'

    const getClaimSpy = environment.spies.claimsV2RestService
      .spyFor('getClaim')
      .mockResolvedValue(
        createClaimDetail(displayClaimId, { appeal_deadline: '2026-04-22' })
      )

    // A failed services fetch intentionally bypasses the duplicate-reload guard
    // (so re-entering the route retries); resolve it to exercise the dedup path.
    const getClaimServicesSpy = environment.spies.claimsV2RestService
      .spyFor('getClaimServices')
      .mockResolvedValue(buildClaimServicesResponse([]))

    await store.loadClaimDetails(routeClaimId)
    await store.loadClaimDetails(routeClaimId)

    expect(getClaimSpy).toHaveBeenCalledTimes(1)
    expect(getClaimSpy).toHaveBeenCalledWith({ id: routeClaimId }, undefined)
    expect(getClaimServicesSpy).toHaveBeenCalledTimes(1)

    expect(store.activeClaimId).toBe(routeClaimId)
    expect(store.claim?.id).toBe(displayClaimId)
    expect(store.loader.isLoading).toBe(false)
    expect(store.claimStatus).toBe('created')
    expect(store.claimAppealDaysUntilDue).toBe(7)
  })

  it('resolves organization name client-side from the organizations store', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimDetailsRouteStore(rootStore)

    const routeClaimId = 'claim-doc-001'
    const displayClaimId = 'CLM-001'

    // The detail endpoint resolves the claim by its unique elastic id; the
    // claim's org ('org-1') is the source of truth. The org name is resolved
    // client-side from the organizations store — no second claims-list lookup.
    environment.spies.claimsV2RestService
      .spyFor('getClaim')
      .mockResolvedValue(createClaimDetail(displayClaimId))

    const getClaimsSpy =
      environment.spies.claimsV2RestService.spyFor('getClaims')

    environment.spies.restService
      .spyFor('getOrganizationList')
      .mockResolvedValue([
        {
          id: 'org-1',
          name: 'Org One',
          status: 'healthy',
          ehr_vendor_id: 'v1',
          created_at: '',
          updated_at: ''
        }
      ])
    await rootStore.stores.organizationsStore.init()

    await store.loadClaimDetails(routeClaimId)

    expect(store.organizationName).toBe('Org One')
    expect(getClaimsSpy).not.toHaveBeenCalled()
  })

  it('carries claim context when navigating from a claim service card', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimDetailsRouteStore(rootStore)
    const navigateSpy = environment.spies.router.spyFor('navigate')
    const routeClaimId = 'claim-doc-001'
    const displayClaimId = 'CLM-001'

    environment.spies.claimsV2RestService
      .spyFor('getClaim')
      .mockResolvedValue(createClaimDetail(displayClaimId))

    await store.loadClaimDetails(routeClaimId)

    store.navigateToService('SVC-001')

    expect(navigateSpy).toHaveBeenCalledWith({
      to: '/claim-flow/2/services/$serviceId/details',
      params: { serviceId: 'SVC-001' },
      search: {
        claimId: routeClaimId,
        orgId: 'org-1'
      }
    })
  })

  it('defaults to created when the claim has no appeal status', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimDetailsRouteStore(rootStore)

    environment.spies.claimsV2RestService
      .spyFor('getClaim')
      .mockResolvedValue(createClaimDetail('CLM-001'))

    await store.loadClaimDetails('CLM-001')

    expect(store.claimStatus).toBe('created')
  })

  it('uses the claim appeal status when it is denied', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimDetailsRouteStore(rootStore)

    environment.spies.claimsV2RestService
      .spyFor('getClaim')
      .mockResolvedValue(
        createClaimDetail('CLM-001', { appeal_status: 'denied' })
      )

    await store.loadClaimDetails('CLM-001')

    expect(store.claimStatus).toBe('denied')
  })

  it('derives details-tab values and denial code severities from claim data', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimDetailsRouteStore(rootStore)

    const claimDetail = createClaimDetail('CLM-001', {
      contract_id: 'contract-7',
      // Denial codes are pre-aggregated at ingest and stored on the claim
      // document as the canonical denial_code_items field; the detail tab reads
      // it directly (no read-time aggregation), matching the denial-codes filter.
      denial_code_items: [
        { code: 'CO16', count: 1, description: 'Missing authorization' },
        { code: 'M51', count: 1, description: 'Missing authorization' },
        { code: 'PR45', count: 1, description: 'Fee schedule adjustment' }
      ]
    })
    const primaryService = claimDetail.services?.[0]

    expect(primaryService).toBeDefined()
    if (!primaryService) {
      throw new Error('Expected primary service fixture')
    }

    primaryService.coverage = {
      coverage_outcome: 'meets_medical_policy',
      coverage_reason: 'Covered per policy',
      policy_plan_id: 'PLAN-123',
      confidence: 0.9,
      code_support: {
        cpt_supported: true,
        dx_supported_any: true,
        matched_dx_codes: ['Z00.00'],
        policy_icd10_count: 1,
        dx_suggestions: []
      }
    }

    environment.spies.claimsV2RestService
      .spyFor('getClaim')
      .mockResolvedValue(claimDetail)

    await store.loadClaimDetails('CLM-001')

    expect(store.detailsTabDateOfService).toBe(
      dateFormatter('2026-04-01T08:00:00.000Z').display()
    )
    expect(store.detailsTabContractId).toBe('contract-7')
    expect(store.detailsTabProcedureCodes).toEqual(['99213'])
    expect(store.detailsTabDenialCodeItems).toEqual([
      {
        code: 'CO16',
        count: 1,
        description: 'Missing authorization'
      },
      {
        code: 'M51',
        count: 1,
        description: 'Missing authorization'
      },
      {
        code: 'PR45',
        count: 1,
        description: 'Fee schedule adjustment'
      }
    ])
  })

  it('returns distinct, non-empty procedure codes across the claim services', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimDetailsRouteStore(rootStore)

    const claimDetail = createClaimDetail('CLM-001')
    const primaryService = claimDetail.services?.[0]

    expect(primaryService).toBeDefined()
    if (!primaryService) {
      throw new Error('Expected primary service fixture')
    }

    claimDetail.services = [
      primaryService,
      {
        ...primaryService,
        id: 'SVC-002',
        procedure: { value: '99213', type: 'CPT' }
      },
      {
        ...primaryService,
        id: 'SVC-003',
        procedure: { value: '99214', type: 'CPT' }
      },
      {
        ...primaryService,
        id: 'SVC-004',
        procedure: { value: '', type: 'CPT' }
      }
    ]

    environment.spies.claimsV2RestService
      .spyFor('getClaim')
      .mockResolvedValue(claimDetail)

    await store.loadClaimDetails('CLM-001')

    expect(store.detailsTabProcedureCodes).toEqual(['99213', '99214'])
  })

  it('loads the contract name from the contracts endpoint for the details tab', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimDetailsRouteStore(rootStore)

    environment.spies.claimsV2RestService
      .spyFor('getClaim')
      .mockResolvedValue(
        createClaimDetail('CLM-001', { contract_id: 'contract-7' })
      )

    const getContractDetailsSpy = environment.spies.contractsRestService
      .spyFor('getContractDetails')
      .mockResolvedValue(
        createContractDetails({
          id: 'contract-7',
          contract_name: 'Aetna PPO Network 2026'
        })
      )

    await store.loadClaimDetails('CLM-001')

    await vi.waitFor(() => {
      expect(store.detailsTabContractName).toBe('Aetna PPO Network 2026')
    })

    expect(getContractDetailsSpy).toHaveBeenCalledWith({ id: 'contract-7' })
    expect(store.detailsTabContractId).toBe('contract-7')
    expect(store.isContractNameLoading).toBe(false)
    expect(store.contractNameLoader.isError).toBe(false)
  })

  it('does not fetch a contract name when the claim has no contract', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimDetailsRouteStore(rootStore)

    environment.spies.claimsV2RestService
      .spyFor('getClaim')
      .mockResolvedValue(createClaimDetail('CLM-001'))

    const getContractDetailsSpy =
      environment.spies.contractsRestService.spyFor('getContractDetails')

    await store.loadClaimDetails('CLM-001')

    expect(store.detailsTabContractId).toBeNull()
    expect(getContractDetailsSpy).not.toHaveBeenCalled()
    expect(store.detailsTabContractName).toBeNull()
    expect(store.isContractNameLoading).toBe(false)
  })

  it('keeps the contract name null and flags the loader when the contract request fails', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimDetailsRouteStore(rootStore)

    environment.spies.claimsV2RestService
      .spyFor('getClaim')
      .mockResolvedValue(
        createClaimDetail('CLM-001', { contract_id: 'contract-7' })
      )

    environment.spies.contractsRestService
      .spyFor('getContractDetails')
      .mockRejectedValue(new Error('contract request failed'))

    await store.loadClaimDetails('CLM-001')

    await vi.waitFor(() => {
      expect(store.contractNameLoader.isError).toBe(true)
    })

    expect(store.detailsTabContractName).toBeNull()
    expect(store.isContractNameLoading).toBe(false)
  })

  it('falls back to encounter checkin when service start date is unavailable', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimDetailsRouteStore(rootStore)

    const claimDetail = createClaimDetail('CLM-001')
    const primaryService = claimDetail.services?.[0]

    expect(primaryService).toBeDefined()
    if (!primaryService) {
      throw new Error('Expected primary service fixture')
    }

    primaryService.dates.start = ''

    environment.spies.claimsV2RestService
      .spyFor('getClaim')
      .mockResolvedValue(claimDetail)

    await store.loadClaimDetails('CLM-001')

    expect(store.detailsTabDateOfService).toBe(
      dateFormatter('2026-04-01T08:00:00.000Z').display()
    )
    expect(store.detailsTabContractId).toBeNull()
  })

  it('uses claim updated_at for approved fallback summary date context', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimDetailsRouteStore(rootStore)

    const claimDetail = createApprovedClaimDetail('CLM-001')
    claimDetail.source_modified_at = '2026-05-10T12:00:00.000Z'
    claimDetail.updated_at = '2026-04-02T12:00:00.000Z'

    environment.spies.claimsV2RestService
      .spyFor('getClaim')
      .mockResolvedValue(claimDetail)

    await store.loadClaimDetails('CLM-001')

    expect(store.claimReviewLastUpdatedAt?.toISOString()).toBe(
      '2026-04-02T12:00:00.000Z'
    )
    expect(store.denialReasoning).not.toContain('04/02/2026')
  })

  it('falls back to claim source_modified_at when updated_at is invalid', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimDetailsRouteStore(rootStore)

    const claimDetail = createApprovedClaimDetail('CLM-001')
    claimDetail.source_modified_at = '2026-05-10T12:00:00.000Z'
    claimDetail.updated_at = 'invalid-date'

    environment.spies.claimsV2RestService
      .spyFor('getClaim')
      .mockResolvedValue(claimDetail)

    await store.loadClaimDetails('CLM-001')

    expect(store.claimReviewLastUpdatedAt?.toISOString()).toBe(
      '2026-05-10T12:00:00.000Z'
    )
    expect(store.denialReasoning).not.toContain('05/10/2026')
  })

  it('treats a claim with no denials and a full payment match as paid in full', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimDetailsRouteStore(rootStore)

    environment.spies.claimsV2RestService
      .spyFor('getClaim')
      .mockResolvedValue(createPaidInFullClaimDetail('CLM-001'))

    await store.loadClaimDetails('CLM-001')

    expect(store.isClaimFullyPaid).toBe(true)
    expect(store.denialReasoning).toBeNull()
    expect(store.claimReviewLastUpdatedAt).toBeNull()
    expect(store.recommendedActions).toEqual([])
  })

  it('does not treat an approved claim with an outstanding balance as paid in full', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimDetailsRouteStore(rootStore)

    environment.spies.claimsV2RestService
      .spyFor('getClaim')
      .mockResolvedValue(createApprovedClaimDetail('CLM-001'))

    await store.loadClaimDetails('CLM-001')

    expect(store.isClaimFullyPaid).toBe(false)
    expect(store.denialReasoning).not.toBeNull()
  })

  it('treats a claim with denied services as paid in full when payments fully reconcile', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimDetailsRouteStore(rootStore)

    environment.spies.claimsV2RestService
      .spyFor('getClaim')
      .mockResolvedValue(createDeniedButPaidInFullClaimDetail('CLM-001'))

    await store.loadClaimDetails('CLM-001')

    expect(store.isClaimDenied).toBe(true)
    expect(store.isClaimFullyPaid).toBe(true)
    expect(store.denialReasoning).toBeNull()
    expect(store.claimReviewLastUpdatedAt).toBeNull()
    expect(store.recommendedActions).toEqual([])
  })

  it('prefers enhanced recommendation action_path for denied-service recommendations', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimDetailsRouteStore(rootStore)

    const claimDetail = createClaimDetail('CLM-001')
    const primaryService = claimDetail.services?.[0]

    expect(primaryService).toBeDefined()
    if (!primaryService) {
      throw new Error('Expected primary service fixture')
    }

    primaryService.recommendation = createServiceRecommendation({
      summary:
        'Fallback summary that should not be used when enhanced data exists.',
      enhanced_recommendation: {
        reference_id: primaryService.id,
        action_path: 'corrected_claim',
        denial_root_cause: 'coding_error_icd10',
        reasoning: 'Resubmit with corrected ICD-10 coding and modifiers.',
        policy_evidence: ['Payer policy section 4.1'],
        clinical_support_points: ['Clinical findings support updated coding'],
        recommended_icd10_codes: ['M54.50'],
        appeal_arguments: ['If needed, appeal with corrected coding evidence'],
        documentation_needed: ['Updated visit note'],
        summary: 'Correct and resubmit claim line coding.',
        confidence_score: 0.92
      }
    })

    claimDetail.services = [
      primaryService,
      {
        ...primaryService,
        id: 'SVC-PAID',
        payment: {
          ...primaryService.payment,
          denied_amount: 0
        },
        recommendation: createServiceRecommendation({
          summary: 'Appeal this paid service recommendation should be ignored.'
        })
      }
    ]

    environment.spies.claimsV2RestService
      .spyFor('getClaim')
      .mockResolvedValue(claimDetail)

    await store.loadClaimDetails('CLM-001')

    expect(store.recommendedActions).toHaveLength(1)
    expect(store.recommendedActions[0]).toMatchObject({
      serviceId: 'SVC-001',
      actionPath: 'corrected_claim',
      description: 'Resubmit with corrected ICD-10 coding and modifiers.',
      tone: 'positive'
    })
    expect(store.recommendedActions[0]?.title).toContain('99213')
  })

  it('infers action_path from recommendation summary when enhanced recommendation is unavailable', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimDetailsRouteStore(rootStore)

    const claimDetail = createClaimDetail('CLM-001')
    const primaryService = claimDetail.services?.[0]

    expect(primaryService).toBeDefined()
    if (!primaryService) {
      throw new Error('Expected primary service fixture')
    }

    primaryService.recommendation = createServiceRecommendation({
      summary:
        'Appeal this denial with additional medical necessity documentation.'
    })

    environment.spies.claimsV2RestService
      .spyFor('getClaim')
      .mockResolvedValue(claimDetail)

    await store.loadClaimDetails('CLM-001')

    expect(store.recommendedActions).toHaveLength(1)
    expect(store.recommendedActions[0]).toMatchObject({
      serviceId: 'SVC-001',
      actionPath: 'appeal_admin',
      description:
        'Appeal this denial with additional medical necessity documentation.',
      tone: 'positive'
    })
    expect(store.recommendedActions[0]?.title).toContain('99213')
  })

  it('returns every recommended action without capping the list length', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimDetailsRouteStore(rootStore)

    const claimDetail = createClaimDetail('CLM-001')
    const primaryService = claimDetail.services?.[0]

    expect(primaryService).toBeDefined()
    if (!primaryService) {
      throw new Error('Expected primary service fixture')
    }

    const createDeniedService = (index: number) => ({
      ...primaryService,
      id: `SVC-00${index + 1}`,
      recommendation: createServiceRecommendation({
        summary: `Appeal service ${index + 1} with supporting documentation.`
      })
    })

    claimDetail.services = Array.from({ length: 4 }, (_, index) =>
      createDeniedService(index)
    )

    environment.spies.claimsV2RestService
      .spyFor('getClaim')
      .mockResolvedValue(claimDetail)

    await store.loadClaimDetails('CLM-001')

    expect(store.recommendedActions).toHaveLength(4)
    expect(store.recommendedActions.map(action => action.serviceId)).toEqual([
      'SVC-001',
      'SVC-002',
      'SVC-003',
      'SVC-004'
    ])
  })

  it('filters Services tab cards with denied-only toggle and updates count labels', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimDetailsRouteStore(rootStore)

    environment.spies.claimsV2RestService
      .spyFor('getClaim')
      .mockResolvedValue(createClaimDetail('CLM-001'))

    // Denied service carries codes; paid service carries [] (ingest-suppressed).
    // The details tab's denied-only toggle filters by the presence of items on
    // the claim-scoped service rows, matching what the services grid renders.
    const getClaimServicesSpy = environment.spies.claimsV2RestService
      .spyFor('getClaimServices')
      .mockResolvedValue(
        buildClaimServicesResponse([
          {
            id: 'SVC-001',
            deniedAmount: 10,
            denialCodeItems: [{ code: 'CO16', count: 1 }]
          },
          { id: 'SVC-PAID', deniedAmount: 0, paidAmount: 70 }
        ])
      )

    await store.loadClaimDetails('CLM-001')

    // The sub-resource is addressed by the same route document id as the claim.
    expect(getClaimServicesSpy).toHaveBeenCalledWith(
      { id: 'CLM-001' },
      expect.objectContaining({ selectedFilters: {} })
    )

    expect(store.servicesTabCardItems).toHaveLength(2)
    expect(store.servicesTabVisibleCountLabel).toBe(
      store.tPlural('routes.claimFlow.2.claimDetails.tabs.services.count', {
        count: 2
      })
    )

    store.setShowDeniedServicesOnly(true)

    expect(store.showDeniedServicesOnly).toBe(true)
    expect(store.servicesTabCardItems).toHaveLength(1)
    expect(store.servicesTabCardItems[0]).toMatchObject({
      serviceId: 'SVC-001',
      status: 'denied'
    })
    expect(store.servicesTabVisibleCountLabel).toBe(
      store.tPlural('routes.claimFlow.2.claimDetails.tabs.services.count', {
        count: 1
      })
    )
  })

  it('builds Services tab card view models for denied, paid, and adjusted services', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimDetailsRouteStore(rootStore)

    environment.spies.claimsV2RestService
      .spyFor('getClaim')
      .mockResolvedValue(createClaimDetail('CLM-001'))

    // Cards render straight from the claim-scoped service rows: status derives
    // from the payment amounts, body copy from the ingest-computed
    // denial_code_items descriptions (same rule as the services grid). Denied
    // service gets its codes; paid gets []; adjusted has no CARC/RARC so
    // ingest emits no items either.
    environment.spies.claimsV2RestService
      .spyFor('getClaimServices')
      .mockResolvedValue(
        buildClaimServicesResponse([
          {
            id: 'SVC-DENIED',
            procedureCode: '11111',
            description: 'Denied service',
            deniedAmount: 33,
            paidAmount: 0,
            allowedAmount: 0,
            denialCodeItems: [
              { code: 'CO16', count: 2, description: 'Missing authorization' },
              { code: 'M51', count: 1, description: 'Missing authorization' }
            ]
          },
          {
            id: 'SVC-PAID',
            procedureCode: '22222',
            description: 'Paid service',
            deniedAmount: 0,
            paidAmount: 44,
            allowedAmount: 44
          },
          {
            id: 'SVC-ADJUSTED',
            procedureCode: '33333',
            description: '',
            deniedAmount: 0,
            paidAmount: 0,
            allowedAmount: 12
          }
        ])
      )

    await store.loadClaimDetails('CLM-001')

    const deniedCard = store.servicesTabCardItems.find(
      card => card.serviceId === 'SVC-DENIED'
    )
    const paidCard = store.servicesTabCardItems.find(
      card => card.serviceId === 'SVC-PAID'
    )
    const adjustedCard = store.servicesTabCardItems.find(
      card => card.serviceId === 'SVC-ADJUSTED'
    )

    expect(deniedCard).toBeDefined()
    if (!deniedCard) {
      throw new Error('Expected denied card fixture')
    }

    expect(paidCard).toBeDefined()
    if (!paidCard) {
      throw new Error('Expected paid card fixture')
    }

    expect(adjustedCard).toBeDefined()
    if (!adjustedCard) {
      throw new Error('Expected adjusted card fixture')
    }

    expect(deniedCard).toMatchObject({
      status: 'denied',
      amount: 33,
      amountTone: 'error',
      tone: 'negative',
      statusLabel: store.t(
        'routes.claimFlow.2.claimDetails.tabs.services.status.denied'
      ),
      description: 'Missing authorization'
    })
    expect(deniedCard.amountLabel).toBe(
      store.t('common.currency', { amount: deniedCard.amount })
    )
    expect(deniedCard.denialCodeItems).toEqual([
      {
        id: 'CO16',
        code: 'CO16'
      },
      {
        id: 'M51',
        code: 'M51'
      }
    ])

    expect(paidCard).toMatchObject({
      status: 'paid',
      amount: 44,
      amountTone: 'success',
      tone: 'positive',
      statusLabel: store.t(
        'routes.claimFlow.2.claimDetails.tabs.services.status.approved'
      ),
      description: store.t(
        'routes.claimFlow.2.claimDetails.tabs.services.status.paidDescription'
      )
    })
    expect(paidCard.denialCodeItems).toEqual([])
    expect(paidCard.amountLabel).toBe(
      store.t('common.currency', { amount: paidCard.amount })
    )

    expect(adjustedCard).toMatchObject({
      status: 'adjusted',
      amount: 12,
      amountTone: 'yellow',
      tone: 'neutral',
      statusLabel: store.t(
        'routes.claimFlow.2.claimDetails.tabs.services.status.adjusted'
      ),
      description: store.t(
        'routes.claimFlow.2.claimDetails.tabs.services.status.adjustedDescription'
      )
    })
    expect(adjustedCard.title).toBe(
      `33333 - ${store.t('routes.claimFlow.2.claimDetails.tabs.services.unknownProcedure')}`
    )
    expect(adjustedCard.amountLabel).toBe(
      store.t('common.currency', { amount: adjustedCard.amount })
    )
  })

  it('uses denial-codes empty state label when no non-paid services with denial codes are visible', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimDetailsRouteStore(rootStore)

    environment.spies.claimsV2RestService
      .spyFor('getClaim')
      .mockResolvedValue(createClaimDetail('CLM-001'))

    // A single fully paid service row: ingest suppresses its denial codes, so
    // the denied-only toggle leaves nothing visible.
    environment.spies.claimsV2RestService
      .spyFor('getClaimServices')
      .mockResolvedValue(
        buildClaimServicesResponse([
          {
            id: 'SVC-PAID-ONLY',
            deniedAmount: 0,
            paidAmount: 55,
            allowedAmount: 55
          }
        ])
      )

    await store.loadClaimDetails('CLM-001')

    store.setShowDeniedServicesOnly(true)

    expect(store.servicesTabCardItems).toHaveLength(0)
    expect(store.servicesTabEmptyStateLabel).toBe(
      store.t(
        'routes.claimFlow.2.claimDetails.tabs.services.emptyStateDenialCodesOnly'
      )
    )
    expect(store.servicesTabVisibleCountLabel).toBe(
      store.tPlural('routes.claimFlow.2.claimDetails.tabs.services.count', {
        count: 0
      })
    )
  })

  it('reads detailsTabDenialCodeItems from the pre-aggregated claim field', async () => {
    // Aggregation, dedup, count accumulation, paid-service suppression and the
    // '(unknown)' sentinel all run at ingest now (covered by the resolver and
    // ingest unit tests) and are stored on the claim document. The detail tab
    // reads that field directly — no read-time aggregation — so it matches the
    // denial-codes filter backed by the same stored denial_code_items.code.
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimDetailsRouteStore(rootStore)

    const denialCodeItems = [
      { code: 'CO16', count: 3, description: 'Missing authorization' },
      { code: 'PR45', count: 1, description: 'Fee schedule adjustment' }
    ]
    const claimDetail = createClaimDetail('CLM-001', {
      denial_code_items: denialCodeItems
    })

    environment.spies.claimsV2RestService
      .spyFor('getClaim')
      .mockResolvedValue(claimDetail)

    await store.loadClaimDetails('CLM-001')

    expect(store.detailsTabDenialCodeItems).toEqual(denialCodeItems)
  })

  it('resets denied-only filter when loading a different claim', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowClaimDetailsRouteStore(rootStore)

    environment.spies.claimsV2RestService
      .spyFor('getClaim')
      .mockImplementation(async request => createClaimDetail(request.id))

    await store.loadClaimDetails('CLM-001')
    store.setShowDeniedServicesOnly(true)

    expect(store.showDeniedServicesOnly).toBe(true)

    await store.loadClaimDetails('CLM-002')

    expect(store.activeClaimId).toBe('CLM-002')
    expect(store.showDeniedServicesOnly).toBe(false)
  })
})
