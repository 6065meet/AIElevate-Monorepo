import { beforeEach, describe, expect, it } from 'vitest'
import { NotFoundError } from '@/library-common-resources/errors/exceptions'
import type { ClaimDomain } from '@/library-common-resources/validators/domains/Claim'
import { ClaimsV2Domain } from '@/library-common-resources/validators/domains/ClaimsV2'
import type { ServiceDomain } from '@/library-common-resources/validators/domains/Service'
import { createTestContext } from '@/src/test/createTestContext'
import { ClaimFlowServiceDetailsRouteStore } from './ClaimFlowServiceDetailsRouteStore'

function createService(
  overrides?: Partial<ServiceDomain.ServiceListItem>
): ServiceDomain.ServiceListItem {
  return {
    id: 'SVC-001',
    claimId: 'CLM-001',
    encounterId: 'ENC-001',
    description: 'Office visit, established patient, moderate complexity',
    procedureCode: '99214',
    procedureType: 'CPT',
    daysUntilDue: 10,
    billedAmount: 185,
    paidAmount: 0,
    deniedAmount: 185,
    potentialAmount: 185,
    appealStatus: 'created',
    serviceStart: '2026-02-15',
    serviceEnd: '2026-02-15',
    patientId: 'PAT-001',
    patientName: 'Jane Doe',
    payer: {
      id: 'payer-1',
      name: 'Aetna'
    },
    ...overrides
  }
}

function createServiceDetailResponse(
  overrides?: Partial<ServiceDomain.ServiceListItem>
): ServiceDomain.ServiceGetResponse {
  return { matchType: 'unique', ...createService(overrides) }
}

function createAmbiguousServiceResponse(
  serviceId = 'SVC-001'
): ServiceDomain.ServiceGetResponse {
  return {
    matchType: 'ambiguous',
    serviceId,
    matches: [
      {
        id: serviceId,
        claimId: 'CLM-A',
        procedureCode: '99214',
        procedureType: 'CPT',
        description: 'Office visit',
        payer: { id: 'payer-1', name: 'Aetna' },
        patientId: 'PAT-A',
        patientName: 'Jane Doe',
        serviceStart: '2026-02-15',
        billedAmount: 185,
        paidAmount: 0,
        deniedAmount: 185,
        potentialAmount: 185,
        appealStatus: 'created',
        organizationId: 'org-1',
        organizationName: 'Org One'
      },
      {
        id: serviceId,
        claimId: 'CLM-B',
        procedureCode: '99214',
        procedureType: 'CPT',
        description: 'Office visit',
        payer: { id: 'payer-2', name: 'Cigna' },
        patientId: 'PAT-B',
        patientName: 'John Roe',
        serviceStart: '2026-02-16',
        billedAmount: 200,
        paidAmount: 0,
        deniedAmount: 200,
        potentialAmount: 200,
        appealStatus: 'created',
        organizationId: 'org-2',
        organizationName: 'Org Two'
      }
    ]
  }
}

function createClaimSummary(
  overrides?: Partial<ClaimsV2Domain.ClaimsV2ListItem>
): ClaimsV2Domain.ClaimsV2ListItem {
  return ClaimsV2Domain.validators.ClaimsV2ListItemSchema.parse({
    id: 'claim-doc-001',
    claimId: 'CLM-001',
    payer: {
      id: 'payer-1',
      name: 'Aetna'
    },
    dateOfService: '2026-04-01',
    daysUntilDue: 7,
    potentialAmount: 185,
    appealStatus: 'created',
    deniedServicesCount: 1,
    servicesCount: 2,
    lastUpdated: '2026-04-02T12:00:00.000Z',
    patient: {
      id: 'patient-1',
      name: 'Jane Doe'
    },
    ...overrides
  })
}

function createClaimsResponse(
  data: ClaimsV2Domain.ClaimsV2ListItem[]
): ClaimsV2Domain.ClaimsV2GetListResponse {
  return {
    data,
    metadata: {
      pagination: {
        type: 'offset',
        page: 1,
        size: 1,
        total: data.length,
        totalPages: Math.max(1, data.length),
        hasMore: false
      },
      sort: [],
      filter: []
    }
  }
}

function createClaimDetail(
  overrides?: Partial<ClaimDomain.ClaimDetail>
): ClaimDomain.ClaimDetail {
  return {
    organization_id: 'org-123',
    id: 'claim-doc-001',
    encounter: {
      id: 'ENC-001',
      checkin: '2026-02-15T08:00:00Z',
      checkout: '2026-02-15T09:00:00Z'
    },
    provider: {
      firstname: 'Ada',
      lastname: 'Lovelace',
      npi: '1234567890'
    },
    summary: 'Claim requires service-line review',
    status: 'in_progress',
    patient: {
      id: 'PAT-001',
      firstname: 'Jane',
      lastname: 'Doe'
    },
    payer: {
      id: 'payer-1',
      name: 'Aetna'
    },
    created_at: '2026-02-15T10:30:00Z',
    updated_at: '2026-02-15T10:30:00Z',
    source_modified_at: '2026-02-15T10:30:00Z',
    recommendation: {
      created_at: '2026-02-15T10:30:00Z',
      confidence_score: 0.97,
      summary: 'Claim-level recommendation summary'
    },
    has837: false,
    services: [
      {
        id: 'SVC-001',
        dates: {
          start: '2026-02-15T08:00:00Z',
          end: '2026-02-15T09:00:00Z'
        },
        procedure: {
          value: '99214',
          type: 'CPT',
          description: 'Office visit, established patient, moderate complexity'
        },
        payment: {
          billed_amount: 185,
          denied_amount: 185,
          allowed_amount: 0,
          paid_amount: 0,
          potential_amount: 185
        },
        adjustments: [
          {
            nature: 'denial',
            type: 'payment',
            created_at: '2026-02-15T10:30:00Z',
            amount: 185,
            carc_code: 'CO-16',
            rarc_code: 'M51',
            description: 'Missing or invalid information'
          }
        ],
        diagnosis: [],
        recommendation: {
          created_at: '2026-02-15T10:30:00Z',
          payment: {
            billed_amount: 185,
            denied_amount: 185,
            allowed_amount: 0,
            paid_amount: 0,
            potential_amount: 185
          },
          confidence_score: 0.97,
          summary: 'Submit a first-level appeal for 99214.',
          enhanced_recommendation: {
            reference_id: 'SVC-001',
            action_path: 'appeal_admin',
            denial_root_cause: 'medical_necessity',
            reasoning:
              'Attach an updated progress note that supports moderate-complexity decision making.',
            policy_evidence: ['UHC contract section 4.2'],
            clinical_support_points: ['Moderate complexity was documented'],
            recommended_icd10_codes: ['R51.9'],
            icd10_rationale: 'The documented symptoms support the diagnosis.',
            recommended_procedure_code: null,
            appeal_arguments: ['Diagnosis supports the billed visit level'],
            appeal_strength: 'moderate',
            documentation_needed: [
              'Progress note - 02/15/2026',
              'Diagnosis clarification letter'
            ],
            summary:
              'Submit a first-level appeal for 99214 - Office Visit, Moderate Complexity.',
            confidence_score: 0.97
          }
        }
      }
    ],
    ...overrides
  }
}

describe('ClaimFlowServiceDetailsRouteStore', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  it('loads a single service using an id filter and resolves detailed recommendation data from beta claim details', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowServiceDetailsRouteStore(rootStore)

    const getServiceSpy = environment.spies.serviceV2RestService
      .spyFor('getService')
      .mockResolvedValue(createServiceDetailResponse())

    const getClaimsSpy = environment.spies.claimsV2RestService
      .spyFor('getClaims')
      .mockResolvedValue(
        createClaimsResponse([
          createClaimSummary({ contractId: 'PPO-2025-MED' })
        ])
      )

    const getClaimSpy = environment.spies.claimsV2RestService
      .spyFor('getClaim')
      .mockResolvedValue(createClaimDetail())

    await store.loadServiceDetails('SVC-001')

    expect(getServiceSpy).toHaveBeenCalledWith(
      { serviceId: 'SVC-001' },
      undefined,
      undefined,
      undefined
    )

    expect(getClaimsSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        startRow: 0,
        pageSize: 1,
        selectedFilters: {
          id: ['CLM-001']
        }
      })
    )

    expect(getClaimSpy).toHaveBeenCalledWith(
      {
        id: 'claim-doc-001'
      },
      undefined
    )

    expect(store.service?.id).toBe('SVC-001')
    expect(store.serviceDetails?.id).toBe('SVC-001')
    expect(store.serviceDetails?.recommendation?.summary).toBe(
      'Submit a first-level appeal for 99214.'
    )
    expect(
      store.serviceDetails?.recommendation?.enhanced_recommendation
        ?.documentation_needed
    ).toEqual(['Progress note - 02/15/2026', 'Diagnosis clarification letter'])
    expect(store.claimDisplayId).toBe('CLM-001')
    expect(store.claimRouteId).toBe('claim-doc-001')
    expect(store.encounterId).toBe('ENC-001')
    expect(store.serviceDisplayId).toBe('SVC-001')
    expect(store.serviceHeadline).toBe(
      '99214 - Office visit, established patient, moderate complexity'
    )
    expect(store.detailsTabContractId).toBe('PPO-2025-MED')
    expect(store.detailsTabProcedureCodes).toEqual(['99214'])
    expect(store.loader.isError).toBe(false)
    expect(store.loader.isLoading).toBe(false)
  })

  it('refetches when the global organization picker changes while showing the disambiguation screen', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowServiceDetailsRouteStore(rootStore)

    const getServiceSpy = environment.spies.serviceV2RestService
      .spyFor('getService')
      .mockResolvedValue(createAmbiguousServiceResponse('SVC-001'))

    rootStore.stores.organizationsStore.setIds(['org-1', 'org-2'])
    await store.loadServiceDetails('SVC-001')

    expect(store.isAmbiguous).toBe(true)
    expect(getServiceSpy).toHaveBeenCalledTimes(1)
    expect(getServiceSpy).toHaveBeenLastCalledWith(
      { serviceId: 'SVC-001' },
      ['org-1', 'org-2'],
      undefined,
      undefined
    )

    // Narrowing the picker must re-run the scoped load even though the
    // serviceId and orgId are unchanged (regression: the dedup guard used to
    // skip this and freeze the disambiguation screen).
    rootStore.stores.organizationsStore.setIds(['org-1'])
    await store.loadServiceDetails('SVC-001')

    expect(getServiceSpy).toHaveBeenCalledTimes(2)
    expect(getServiceSpy).toHaveBeenLastCalledWith(
      { serviceId: 'SVC-001' },
      ['org-1'],
      undefined,
      undefined
    )
  })

  it('passes claim fallback context to the service detail request', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowServiceDetailsRouteStore(rootStore)

    const getServiceSpy = environment.spies.serviceV2RestService
      .spyFor('getService')
      .mockResolvedValue(createServiceDetailResponse({ claimId: undefined }))

    await store.loadServiceDetails('SVC-001', 'org-1', 'claim-doc-001')

    expect(getServiceSpy).toHaveBeenCalledWith(
      { serviceId: 'SVC-001' },
      undefined,
      'org-1',
      'claim-doc-001'
    )
  })

  it('returns no contract id or procedure codes when the claim has neither', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowServiceDetailsRouteStore(rootStore)

    environment.spies.serviceV2RestService
      .spyFor('getService')
      .mockResolvedValue(createServiceDetailResponse({ procedureCode: null }))

    environment.spies.claimsV2RestService
      .spyFor('getClaims')
      .mockResolvedValue(createClaimsResponse([createClaimSummary()]))

    environment.spies.claimsV2RestService
      .spyFor('getClaim')
      .mockResolvedValue(createClaimDetail())

    await store.loadServiceDetails('SVC-001')

    expect(store.detailsTabContractId).toBeNull()
    expect(store.detailsTabProcedureCodes).toEqual([])
  })

  it('records a loader error when the service cannot be found', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowServiceDetailsRouteStore(rootStore)

    environment.spies.serviceV2RestService
      .spyFor('getService')
      .mockRejectedValue(new NotFoundError('Service not found: SVC-404'))

    await store.loadServiceDetails('SVC-404')

    expect(store.service).toBeNull()
    expect(store.loader.isError).toBe(true)
    expect(store.loader.error?.message).toBe('Service not found: SVC-404')
  })

  it('matches fake-mode composite service ids back to the base service id in claim details', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowServiceDetailsRouteStore(rootStore)

    environment.spies.serviceV2RestService
      .spyFor('getService')
      .mockResolvedValue(
        createServiceDetailResponse({
          id: 'missing-002-service-1_TST-MISSING-002',
          claimId: 'TST-MISSING-002'
        })
      )

    environment.spies.claimsV2RestService.spyFor('getClaims').mockResolvedValue(
      createClaimsResponse([
        createClaimSummary({
          id: 'TST-MISSING-002',
          claimId: 'TST-MISSING-002'
        })
      ])
    )

    environment.spies.claimsV2RestService.spyFor('getClaim').mockResolvedValue(
      (() => {
        const fallbackClaimDetail = createClaimDetail()
        const fallbackService = fallbackClaimDetail.services?.[0]

        if (!fallbackService) {
          throw new Error('Expected createClaimDetail to provide a service')
        }

        return createClaimDetail({
          id: 'TST-MISSING-002',
          services: [
            {
              ...fallbackService,
              id: 'missing-002-service-1'
            }
          ]
        })
      })()
    )

    await store.loadServiceDetails('missing-002-service-1_TST-MISSING-002')

    expect(store.loader.isError).toBe(false)
    expect(store.service?.id).toBe('missing-002-service-1_TST-MISSING-002')
    expect(store.serviceDetails?.id).toBe('missing-002-service-1')
  })

  it('normalizes and clamps recommendation confidence scores before exposing them', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowServiceDetailsRouteStore(rootStore)

    environment.spies.serviceV2RestService
      .spyFor('getService')
      .mockResolvedValue(createServiceDetailResponse())

    environment.spies.claimsV2RestService
      .spyFor('getClaims')
      .mockResolvedValue(createClaimsResponse([createClaimSummary()]))

    environment.spies.claimsV2RestService.spyFor('getClaim').mockResolvedValue(
      (() => {
        const fallbackService = createClaimDetail().services?.[0]

        if (!fallbackService?.recommendation) {
          throw new Error(
            'Expected createClaimDetail to provide a service recommendation'
          )
        }

        return createClaimDetail({
          services: [
            {
              ...fallbackService,
              recommendation: {
                ...fallbackService.recommendation,
                confidence_score: 150,
                summary: 'Submit a first-level appeal for 99214.',
                enhanced_recommendation: fallbackService.recommendation
                  .enhanced_recommendation
                  ? {
                      ...fallbackService.recommendation.enhanced_recommendation,
                      confidence_score: 150
                    }
                  : undefined
              }
            }
          ]
        })
      })()
    )

    await store.loadServiceDetails('SVC-001')

    expect(store.recommendedActionsConfidenceScore).toBe(100)
  })

  it('builds appeal comparison rows from enhanced recommendation fallbacks', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowServiceDetailsRouteStore(rootStore)

    environment.spies.serviceV2RestService
      .spyFor('getService')
      .mockResolvedValue(createServiceDetailResponse())

    environment.spies.claimsV2RestService
      .spyFor('getClaims')
      .mockResolvedValue(createClaimsResponse([createClaimSummary()]))

    environment.spies.claimsV2RestService.spyFor('getClaim').mockResolvedValue(
      createClaimDetail({
        services: [
          {
            id: 'SVC-001',
            dates: {
              start: '2026-02-15T08:00:00Z',
              end: '2026-02-15T09:00:00Z'
            },
            procedure: {
              value: '99214',
              type: 'CPT',
              description:
                'Office visit, established patient, moderate complexity'
            },
            payment: {
              billed_amount: 185,
              denied_amount: 185,
              allowed_amount: 0,
              paid_amount: 0,
              potential_amount: 185
            },
            adjustments: [
              {
                nature: 'denial',
                type: 'payment',
                created_at: '2026-02-15T10:30:00Z',
                amount: 185,
                carc_code: 'CO-16',
                rarc_code: 'M51',
                description: 'Missing or invalid information'
              }
            ],
            diagnosis: [
              {
                value: 'R51.9',
                type: 'ICD-10-CM',
                description: 'Headache'
              }
            ],
            recommendation: {
              created_at: '2026-02-15T10:30:00Z',
              payment: {
                billed_amount: 185,
                denied_amount: 185,
                allowed_amount: 0,
                paid_amount: 0,
                potential_amount: 185
              },
              confidence_score: 0.97,
              summary: 'Submit a first-level appeal for 99215.',
              enhanced_recommendation: {
                reference_id: 'SVC-001',
                action_path: 'appeal_admin',
                denial_root_cause: 'medical_necessity',
                reasoning:
                  'Attach an updated progress note that supports higher-complexity decision making.',
                policy_evidence: ['UHC contract section 4.2'],
                clinical_support_points: ['Complex symptoms were documented'],
                recommended_icd10_codes: ['G44.1'],
                icd10_rationale:
                  'The documented symptoms support the migraine diagnosis.',
                recommended_procedure_code: '99215',
                appeal_arguments: ['Diagnosis supports the billed visit level'],
                appeal_strength: 'moderate',
                documentation_needed: [
                  'Progress note - 02/15/2026',
                  'Diagnosis clarification letter'
                ],
                summary:
                  'Submit a first-level appeal for 99215 - Office Visit, High Complexity.',
                confidence_score: 0.97
              }
            }
          }
        ]
      })
    )

    await store.loadServiceDetails('SVC-001')

    expect(store.documentationNeededItems).toEqual([
      {
        id: 'SVC-001-documentation-needed-0',
        label: 'Progress note - 02/15/2026'
      },
      {
        id: 'SVC-001-documentation-needed-1',
        label: 'Diagnosis clarification letter'
      }
    ])

    expect(store.appealComparisonRows).toEqual([
      {
        id: 'SVC-001-procedure',
        category: 'procedure',
        thisClaimValues: [
          {
            id: 'SVC-001-procedure-claim-0',
            primary: '99214',
            secondary: 'Office visit, established patient, moderate complexity'
          }
        ],
        recommendationValues: [
          {
            id: 'SVC-001-procedure-recommendation-0',
            primary: '99215',
            secondary: null
          }
        ],
        recommendationTone: 'positive'
      },
      {
        id: 'SVC-001-diagnosis',
        category: 'diagnosis',
        thisClaimValues: [
          {
            id: 'SVC-001-diagnosis-claim-0',
            primary: 'R51.9',
            secondary: 'Headache'
          }
        ],
        recommendationValues: [
          {
            id: 'SVC-001-diagnosis-recommendation-1',
            primary: 'G44.1',
            secondary: 'The documented symptoms support the migraine diagnosis.'
          }
        ],
        recommendationTone: 'positive'
      }
    ])
  })

  it('does not borrow the original claim diagnosis description for the recommendation column when recommendation description is empty', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowServiceDetailsRouteStore(rootStore)

    environment.spies.serviceV2RestService
      .spyFor('getService')
      .mockResolvedValue(createServiceDetailResponse())

    environment.spies.claimsV2RestService
      .spyFor('getClaims')
      .mockResolvedValue(createClaimsResponse([createClaimSummary()]))

    environment.spies.claimsV2RestService.spyFor('getClaim').mockResolvedValue(
      createClaimDetail({
        services: [
          {
            id: 'SVC-001',
            dates: {
              start: '2026-02-15T08:00:00Z',
              end: '2026-02-15T09:00:00Z'
            },
            procedure: {
              value: '99214',
              type: 'CPT',
              description:
                'Office visit, established patient, moderate complexity'
            },
            payment: {
              billed_amount: 185,
              denied_amount: 185,
              allowed_amount: 0,
              paid_amount: 0,
              potential_amount: 185
            },
            adjustments: [],
            diagnosis: [
              {
                value: 'N18.4',
                type: 'ICD-10-CM',
                description: 'Chronic kidney disease, stage 4 (severe)'
              }
            ],
            recommendation: {
              created_at: '2026-02-15T10:30:00Z',
              payment: {
                billed_amount: 185,
                denied_amount: 185,
                allowed_amount: 0,
                paid_amount: 0,
                potential_amount: 185
              },
              // Recommendation carries the same code but with an empty description —
              // simulating what ES stores when the AI pipeline omits the field.
              diagnosis: [
                {
                  value: 'N18.4',
                  type: 'ICD-10',
                  description: ''
                }
              ]
            }
          }
        ]
      })
    )

    await store.loadServiceDetails('SVC-001')

    expect(store.appealComparisonRows).toEqual([
      {
        // No recommendation.procedure set → procedure is treated as removed; only
        // "This Claim" shows a value, recommendation side is empty.
        id: 'SVC-001-procedure',
        category: 'procedure',
        thisClaimValues: [
          {
            id: 'SVC-001-procedure-claim-0',
            primary: '99214',
            secondary: 'Office visit, established patient, moderate complexity'
          }
        ],
        recommendationValues: [],
        recommendationTone: 'neutral'
      },
      {
        id: 'SVC-001-diagnosis',
        category: 'diagnosis',
        // "This Claim" shows the original description from service.diagnosis.
        thisClaimValues: [
          {
            id: 'SVC-001-diagnosis-claim-0',
            primary: 'N18.4',
            secondary: 'Chronic kidney disease, stage 4 (severe)'
          }
        ],
        // "Recommendation" must NOT inherit the original description — the recommendation
        // explicitly stored an empty string so secondary must be null.
        recommendationValues: [
          {
            id: 'SVC-001-diagnosis-recommendation-0',
            primary: 'N18.4',
            secondary: null
          }
        ],
        recommendationTone: 'positive'
      }
    ])
  })

  it('reads overview denial codes from the pre-aggregated service denialCodeItems field', async () => {
    // Denial codes are pre-aggregated at ingest (paid services suppressed,
    // '(unknown)' sentinel, counts/dedup applied — covered by the resolver and
    // ingest unit tests) and surfaced on the service API response. The overview
    // card reads that field directly with no read-time aggregation.
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowServiceDetailsRouteStore(rootStore)

    const denialCodeItems = [
      {
        code: 'CO-4',
        count: 2,
        description:
          'Service billed is inconsistent with the diagnosis code on the claim'
      },
      {
        code: 'M-76',
        count: 1,
        description:
          'Missing or incomplete information. Provider documentation does not support visit level'
      }
    ]

    environment.spies.serviceV2RestService
      .spyFor('getService')
      .mockResolvedValue(createServiceDetailResponse({ denialCodeItems }))

    environment.spies.claimsV2RestService
      .spyFor('getClaims')
      .mockResolvedValue(createClaimsResponse([createClaimSummary()]))

    await store.loadServiceDetails('SVC-001')

    expect(store.overviewCardIssueItems).toEqual(denialCodeItems)
  })

  it('returns an empty overview issue list when the detailed service has no adjustments', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowServiceDetailsRouteStore(rootStore)

    environment.spies.serviceV2RestService
      .spyFor('getService')
      .mockResolvedValue(createServiceDetailResponse())

    environment.spies.claimsV2RestService
      .spyFor('getClaims')
      .mockResolvedValue(createClaimsResponse([createClaimSummary()]))

    environment.spies.claimsV2RestService.spyFor('getClaim').mockResolvedValue(
      (() => {
        const fallbackService = createClaimDetail().services?.[0]

        if (!fallbackService) {
          throw new Error('Expected createClaimDetail to provide a service')
        }

        return createClaimDetail({
          services: [
            {
              ...fallbackService,
              adjustments: []
            }
          ]
        })
      })()
    )

    await store.loadServiceDetails('SVC-001')

    expect(store.overviewCardIssueItems).toEqual([])
  })

  it('returns empty overview issue items for a paid (approved) service even when adjustment records exist', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowServiceDetailsRouteStore(rootStore)

    environment.spies.serviceV2RestService
      .spyFor('getService')
      .mockResolvedValue(createServiceDetailResponse())

    environment.spies.claimsV2RestService
      .spyFor('getClaims')
      .mockResolvedValue(createClaimsResponse([createClaimSummary()]))

    environment.spies.claimsV2RestService.spyFor('getClaim').mockResolvedValue(
      (() => {
        const fallbackService = createClaimDetail().services?.[0]

        if (!fallbackService) {
          throw new Error('Expected createClaimDetail to provide a service')
        }

        return createClaimDetail({
          services: [
            {
              ...fallbackService,
              // paid: no denial amount, positive paid amount
              payment: {
                ...fallbackService.payment,
                denied_amount: 0,
                paid_amount: 185
              },
              adjustments: [
                {
                  nature: 'denial',
                  type: 'payment',
                  created_at: '2026-02-15T10:30:00Z',
                  amount: 0,
                  carc_code: 'CO-4',
                  description: 'Service inconsistent with diagnosis'
                }
              ]
            }
          ]
        })
      })()
    )

    await store.loadServiceDetails('SVC-001')

    expect(store.overviewCardIssueItems).toEqual([])
  })
})
