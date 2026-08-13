import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ClaimDomain } from '@/library-common-resources/validators/domains/Claim'
import type { ClaimsV2Domain } from '@/library-common-resources/validators/domains/ClaimsV2'
import { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import type { EncounterDomain } from '@/library-common-resources/validators/domains/Encounter'
import { createTestContext } from '@/src/test/createTestContext'
import { ClaimFlowEncounterDetailsRouteStore } from './ClaimFlowEncounterDetailsRouteStore'

type UniqueEncounterGetResponse = Extract<
  EncounterDomain.EncounterGetResponse,
  { matchType: 'unique' }
>

function createEncounter(
  overrides?: Partial<UniqueEncounterGetResponse>
): UniqueEncounterGetResponse {
  return {
    matchType: 'unique',
    id: 'ENC-001',
    claimId: 'CLM-001',
    payer: {
      id: 'payer-1',
      name: 'Aetna'
    },
    dateOfService: '2026-04-01',
    appealDeadline: '2026-04-22',
    potentialAmount: 1200,
    billedAmount: 5000,
    allowedAmount: 900,
    paidAmount: 800,
    deniedAmount: 100,
    lastUpdated: '2026-04-02T12:00:00.000Z',
    deniedServicesCount: 1,
    servicesCount: 2,
    status: 'created',
    patientName: 'Doe, Jane',
    patientId: 'PAT-001',
    providerNpi: '1234567890',
    contractId: 'encounter-contract-id',
    contractName: 'Encounter Contract Name',
    ...overrides
  }
}

function createClaimSummary(
  overrides?: Partial<ClaimsV2Domain.ClaimsV2ListItem>
): ClaimsV2Domain.ClaimsV2ListItem {
  return {
    id: 'claim-es-id-1',
    claimId: 'CLM-001',
    payer: {
      id: 'payer-1',
      name: 'Aetna'
    },
    dateOfService: '2026-04-01',
    appealDeadline: '2026-04-22',
    potentialAmount: 1200,
    appealStatus: 'created',
    deniedServicesCount: 1,
    servicesCount: 2,
    lastUpdated: '2026-04-02T12:00:00.000Z',
    patient: {
      id: 'PAT-001',
      name: 'Doe, Jane'
    },
    contractId: 'contract-7',
    ...overrides
  }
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

function createClaimDetail(): ClaimDomain.ClaimDetail {
  return {
    organization_id: 'org-1',
    id: 'CLM-001',
    encounter: {
      id: 'ENC-001'
    },
    provider: {
      firstname: 'John',
      lastname: 'Smith',
      npi: '1234567890'
    },
    summary: 'Claim summary',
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
    created_at: '2026-04-01T08:00:00.000Z',
    updated_at: '2026-04-01T09:00:00.000Z',
    source_modified_at: '2026-04-01T09:00:00.000Z',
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
          type: 'CPT'
        },
        payment: {
          billed_amount: 100,
          denied_amount: 10,
          allowed_amount: 90,
          paid_amount: 80,
          potential_amount: 20
        },
        adjustments: [],
        diagnosis: []
      }
    ]
  }
}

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

describe('ClaimFlowEncounterDetailsRouteStore', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  it('resolves the display name for the linked claim contract', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowEncounterDetailsRouteStore(rootStore)

    environment.spies.encounterV2RestService
      .spyFor('getEncounter')
      .mockResolvedValue(createEncounter())

    // Deliberately resolves off-type (null) to simulate a missing timeline; the
    // service signature is non-nullable so vitest needs the `never` cast. A
    // full RecoveryTimelineResponse fixture would add noise irrelevant to this test.
    environment.spies.recoveryTimelineRestService
      .spyFor('getEncounterTimeline')
      .mockResolvedValue(null as never)

    environment.spies.claimsV2RestService
      .spyFor('getClaims')
      .mockResolvedValue(createClaimsResponse([createClaimSummary()]))

    environment.spies.claimsV2RestService
      .spyFor('getClaim')
      .mockResolvedValue(createClaimDetail())

    const getContractDetailsSpy = environment.spies.contractsRestService
      .spyFor('getContractDetails')
      .mockResolvedValue(
        createContractDetails({
          id: 'contract-7',
          contract_name: 'Aetna PPO Network 2026'
        })
      )

    await store.loadEncounterDetails('ENC-001')

    await vi.waitFor(() => {
      expect(store.detailsTabContractName).toBe('Aetna PPO Network 2026')
    })

    expect(store.detailsTabContractId).toBe('contract-7')
    expect(getContractDetailsSpy).toHaveBeenCalledWith({ id: 'contract-7' })
    expect(store.contractNameLoader.isError).toBe(false)
  })

  it('uses the canonical encounter denialCodeItems response field', async () => {
    const environment = testContext.createEnvironment()
    const { rootStore } = testContext.createStores()
    const store = new ClaimFlowEncounterDetailsRouteStore(rootStore)
    const denialCodeItems = [
      { code: 'CO-45', count: 2, description: 'Charge exceeds fee schedule' }
    ]

    environment.spies.encounterV2RestService
      .spyFor('getEncounter')
      .mockResolvedValue(createEncounter({ denialCodeItems }))
    // Off-type null timeline stub — see comment in the first test.
    environment.spies.recoveryTimelineRestService
      .spyFor('getEncounterTimeline')
      .mockResolvedValue(null as never)
    environment.spies.claimsV2RestService
      .spyFor('getClaims')
      .mockResolvedValue(createClaimsResponse([]))

    await store.loadEncounterDetails('ENC-001')

    expect(store.detailsTabDenialCodeItems).toEqual(denialCodeItems)
  })
})
