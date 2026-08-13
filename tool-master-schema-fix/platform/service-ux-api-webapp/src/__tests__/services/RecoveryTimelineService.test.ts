import { NotFoundError } from '@/library-common-resources/errors/exceptions'
import { createFixture } from '@/library-common-resources/testing/utils'
import { SearchResults } from '@/library-common-resources/utils/parsers/SearchResults'
import type { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { RecoveryTimelineDomain } from '@/library-common-resources/validators/domains/RecoveryTimeline'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { TestUtils } from '@/src/lib/tests/TestUtils'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function buildSearchResults(
  docs: RecoveryTimelineDomain.ClaimServiceHit[]
): SearchResults {
  const raw: CommonDomain.EsSearchResults = {
    hits: {
      total: { value: docs.length, relation: 'eq' },
      hits: docs.map(doc => ({
        _id: doc.id,
        _index: 'claim_services',
        _score: null,
        _source: doc
      }))
    }
  }

  return new SearchResults(raw)
}

// Builds a claims-index search result where each claim's ES _id differs from
// its business id, mirroring real claims (ES auto-generates the _id).
function buildClaimSearchResults(
  claims: Array<{ id: string; esId: string }>
): SearchResults {
  const raw: CommonDomain.EsSearchResults = {
    hits: {
      total: { value: claims.length, relation: 'eq' },
      hits: claims.map(c => ({
        _id: c.esId,
        _index: 'claims',
        _score: null,
        _source: { id: c.id }
      }))
    }
  }

  return new SearchResults(raw)
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('RecoveryTimelineService', () => {
  const testEnvironment = TestUtils.createTestEnvironment()
  const service = testEnvironment.recoveryTimelineService
  const userContext = {
    requestId: 'req-test',
    userId: 'user@test.com'
  } satisfies UserDomain.UserContext

  beforeEach(() => {
    testEnvironment.mockClear()
    vi.clearAllMocks()

    // Detail reads resolve the org scope via getOrganizationList when no
    // explicit organizationIds are provided; give it a benign default so
    // buildOrganizationScopeFilters succeeds.
    testEnvironment.spies.organizationsController
      .spyFor('getOrganizationList')
      .mockResolvedValue(
        createFixture(OrganizationDomain.validators.OrganizationListSchema)
      )
  })

  // -------------------------------------------------------------------------

  describe('getService', () => {
    it('throws NotFoundError when the service document does not exist', async () => {
      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockResolvedValue(buildSearchResults([]))

      await expect(
        service.getService('missing-svc', userContext)
      ).rejects.toThrow(NotFoundError)
    })

    it('returns the matched service document', async () => {
      const svc = createFixture(
        RecoveryTimelineDomain.validators.ClaimServiceHitSchema
      )
      svc.id = 'svc-1'

      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockResolvedValue(buildSearchResults([svc]))

      const result = await service.getService('svc-1', userContext)

      expect(result.id).toBe('svc-1')
    })
  })

  // -------------------------------------------------------------------------

  describe('getServicesForEncounter', () => {
    it('returns an empty array when no services exist for the encounter', async () => {
      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockResolvedValue(buildSearchResults([]))

      const result = await service.getServicesForEncounter('enc-1', userContext)

      expect(result).toHaveLength(0)
    })

    it('returns all services for the encounter', async () => {
      const svc1 = createFixture(
        RecoveryTimelineDomain.validators.ClaimServiceHitSchema,
        { seed: 1 }
      )
      svc1.encounter_id = 'enc-1'

      const svc2 = createFixture(
        RecoveryTimelineDomain.validators.ClaimServiceHitSchema,
        { seed: 2 }
      )
      svc2.encounter_id = 'enc-1'

      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockResolvedValue(buildSearchResults([svc1, svc2]))

      const result = await service.getServicesForEncounter('enc-1', userContext)

      expect(result).toHaveLength(2)
    })
  })

  // -------------------------------------------------------------------------

  describe('resolveClaimEsIdMap', () => {
    it('returns an empty map and skips the query when there are no services', async () => {
      const searchSpy =
        testEnvironment.spies.dataService.spyFor('searchDocuments')

      const result = await service.resolveClaimEsIdMap([], userContext)

      expect(result.size).toBe(0)
      expect(searchSpy).not.toHaveBeenCalled()
    })

    it('maps each unique business claim id to its claim document ES _id', async () => {
      const svc1 = createFixture(
        RecoveryTimelineDomain.validators.ClaimServiceHitSchema,
        { seed: 1 }
      )
      svc1.claim_id = 'clm-1'

      const svc2 = createFixture(
        RecoveryTimelineDomain.validators.ClaimServiceHitSchema,
        { seed: 2 }
      )
      svc2.claim_id = 'clm-2'

      // Two services share clm-1 to exercise de-duplication.
      const svc3 = createFixture(
        RecoveryTimelineDomain.validators.ClaimServiceHitSchema,
        { seed: 3 }
      )
      svc3.claim_id = 'clm-1'

      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockResolvedValue(
          buildClaimSearchResults([
            { id: 'clm-1', esId: 'es-clm-1' },
            { id: 'clm-2', esId: 'es-clm-2' }
          ])
        )

      const result = await service.resolveClaimEsIdMap(
        [svc1, svc2, svc3],
        userContext
      )

      expect(result.get('clm-1')).toBe('es-clm-1')
      expect(result.get('clm-2')).toBe('es-clm-2')
      expect(result.size).toBe(2)
    })

    it('omits claims the lookup does not return', async () => {
      const svc = createFixture(
        RecoveryTimelineDomain.validators.ClaimServiceHitSchema
      )
      svc.claim_id = 'clm-1'

      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockResolvedValue(buildClaimSearchResults([]))

      const result = await service.resolveClaimEsIdMap([svc], userContext)

      expect(result.size).toBe(0)
    })
  })

  // -------------------------------------------------------------------------

  describe('buildTimeline', () => {
    it('returns an empty timeline when no services are provided', () => {
      const result = service.buildTimeline([], new Map())

      expect(result.claims).toHaveLength(0)
      expect(result.serviceLines).toHaveLength(0)
      expect(result.summary).toEqual({
        allowedAmount: 0,
        recoveredAmount: 0,
        recoveryRate: 0
      })
    })

    it('deduplicates services with the same id before building the timeline', () => {
      const svc = createFixture(
        RecoveryTimelineDomain.validators.ClaimServiceHitSchema
      )
      svc.id = 'svc-1'
      svc.claim_id = 'clm-1'
      svc.encounter_id = 'enc-1'
      svc.dates.start = '2024-01-10T00:00:00Z'
      svc.dates.end = '2024-01-20T00:00:00Z'
      svc.payment.paid_amount = 150
      svc.payment.allowed_amount = 300

      // Simulate ES returning 3 duplicate documents for the same service
      const result = service.buildTimeline([svc, svc, svc], new Map())

      expect(result.serviceLines).toHaveLength(1)
      expect(result.summary.allowedAmount).toBe(300)
      expect(result.summary.recoveredAmount).toBe(150)
    })

    it('builds a timeline with correct summary and service line points', () => {
      const svc = createFixture(
        RecoveryTimelineDomain.validators.ClaimServiceHitSchema
      )
      svc.claim_id = 'clm-1'
      svc.encounter_id = 'enc-1'
      svc.dates.start = '2024-01-10T00:00:00Z'
      svc.dates.end = '2024-01-20T00:00:00Z'
      svc.payment.paid_amount = 150
      svc.payment.allowed_amount = 300

      const result = service.buildTimeline(
        [svc],
        new Map([['clm-1', 'es-clm-1']])
      )

      expect(result.claims).toHaveLength(1)
      // id is the resolved ES routing id; claimId is the business display id.
      expect(result.claims[0].id).toBe('es-clm-1')
      expect(result.claims[0].claimId).toBe('clm-1')
      expect(result.serviceLines).toHaveLength(1)
      expect(result.summary.allowedAmount).toBe(300)
      expect(result.summary.recoveredAmount).toBe(150)
      expect(result.summary.recoveryRate).toBeCloseTo(0.5)
    })

    it('falls back to the business claim id when the ES _id is not resolved', () => {
      const svc = createFixture(
        RecoveryTimelineDomain.validators.ClaimServiceHitSchema
      )
      svc.claim_id = 'clm-1'
      svc.dates.start = '2024-01-10T00:00:00Z'
      svc.dates.end = '2024-01-20T00:00:00Z'

      const result = service.buildTimeline([svc], new Map())

      expect(result.claims[0].id).toBe('clm-1')
      expect(result.claims[0].claimId).toBe('clm-1')
    })

    it('groups multiple services under the same claim into one claim marker', () => {
      const svc1 = createFixture(
        RecoveryTimelineDomain.validators.ClaimServiceHitSchema,
        { seed: 1 }
      )
      svc1.id = 'svc-1'
      svc1.claim_id = 'clm-1'
      svc1.encounter_id = 'enc-1'
      svc1.dates.start = '2024-01-10T00:00:00Z'
      svc1.dates.end = '2024-01-10T01:00:00Z'

      const svc2 = createFixture(
        RecoveryTimelineDomain.validators.ClaimServiceHitSchema,
        { seed: 2 }
      )
      svc2.id = 'svc-2'
      svc2.claim_id = 'clm-1'
      svc2.encounter_id = 'enc-1'
      svc2.dates.start = '2024-01-11T00:00:00Z'
      svc2.dates.end = '2024-01-11T01:00:00Z'

      const result = service.buildTimeline([svc1, svc2], new Map())

      expect(result.claims).toHaveLength(1)
      expect(result.serviceLines).toHaveLength(2)
    })

    it('step-function points are 0 before a claim date and paid_amount at/after it', () => {
      const svc1 = createFixture(
        RecoveryTimelineDomain.validators.ClaimServiceHitSchema,
        { seed: 1 }
      )
      svc1.id = 'svc-1'
      svc1.claim_id = 'clm-1'
      svc1.encounter_id = 'enc-1'
      svc1.dates.start = '2024-01-10T00:00:00Z'
      svc1.dates.end = '2024-01-15T00:00:00Z'
      svc1.payment.paid_amount = 100
      svc1.payment.allowed_amount = 200

      const svc2 = createFixture(
        RecoveryTimelineDomain.validators.ClaimServiceHitSchema,
        { seed: 2 }
      )
      svc2.id = 'svc-2'
      svc2.claim_id = 'clm-2'
      svc2.encounter_id = 'enc-1'
      svc2.dates.start = '2024-01-20T00:00:00Z'
      svc2.dates.end = '2024-01-25T00:00:00Z'
      svc2.payment.paid_amount = 50
      svc2.payment.allowed_amount = 100

      const result = service.buildTimeline([svc1, svc2], new Map())

      // svc1 belongs to clm-1 (date 2024-01-10), svc2 to clm-2 (date 2024-01-20).
      // svc1 points: [100, 100] (at clm-1 date and clm-2 date, both >= its own date)
      // svc2 points: [0, 50] (clm-1 date 2024-01-10 < clm-2 date 2024-01-20)
      const line1 = result.serviceLines.find(l => l.id === 'svc-1')
      const line2 = result.serviceLines.find(l => l.id === 'svc-2')

      expect(line1).toBeDefined()
      expect(line2).toBeDefined()
      if (!line1 || !line2) return

      expect(line1.points).toHaveLength(2)
      expect(line1.points[0].recoveredAmount).toBe(100)
      expect(line1.points[1].recoveredAmount).toBe(100)

      expect(line2.points).toHaveLength(2)
      expect(line2.points[0].recoveredAmount).toBe(0)
      expect(line2.points[1].recoveredAmount).toBe(50)
    })

    it('scopes service lines to the filtered service while keeping all claim markers', () => {
      const svc1 = createFixture(
        RecoveryTimelineDomain.validators.ClaimServiceHitSchema,
        { seed: 1 }
      )
      svc1.id = 'svc-1'
      svc1.claim_id = 'clm-1'
      svc1.encounter_id = 'enc-1'
      svc1.dates.start = '2024-01-10T00:00:00Z'
      svc1.dates.end = '2024-01-15T00:00:00Z'
      svc1.payment.paid_amount = 100
      svc1.payment.allowed_amount = 200

      const svc2 = createFixture(
        RecoveryTimelineDomain.validators.ClaimServiceHitSchema,
        { seed: 2 }
      )
      svc2.id = 'svc-2'
      svc2.claim_id = 'clm-2'
      svc2.encounter_id = 'enc-1'
      svc2.dates.start = '2024-01-20T00:00:00Z'
      svc2.dates.end = '2024-01-25T00:00:00Z'
      svc2.payment.paid_amount = 50
      svc2.payment.allowed_amount = 100

      const result = service.buildTimeline([svc1, svc2], new Map(), 'svc-1')

      // Claims markers span the full encounter (both claims present)
      expect(result.claims).toHaveLength(2)

      // Service lines are scoped to svc-1 only
      expect(result.serviceLines).toHaveLength(1)
      expect(result.serviceLines[0].id).toBe('svc-1')

      // Summary is scoped to svc-1 only
      expect(result.summary.allowedAmount).toBe(200)
      expect(result.summary.recoveredAmount).toBe(100)
    })

    it('scopes claim marker amounts to the filtered service line', () => {
      // clm-1 holds two services; only svc-1a is being viewed. The clm-1 marker
      // tooltip must reflect svc-1a's amounts, not the full-claim aggregate.
      const svc1a = createFixture(
        RecoveryTimelineDomain.validators.ClaimServiceHitSchema,
        { seed: 1 }
      )
      svc1a.id = 'svc-1a'
      svc1a.claim_id = 'clm-1'
      svc1a.encounter_id = 'enc-1'
      svc1a.dates.start = '2024-01-10T00:00:00Z'
      svc1a.dates.end = '2024-01-15T00:00:00Z'
      svc1a.payment.billed_amount = 75
      svc1a.payment.denied_amount = 75
      svc1a.payment.paid_amount = 10
      svc1a.payment.allowed_amount = 60

      const svc1b = createFixture(
        RecoveryTimelineDomain.validators.ClaimServiceHitSchema,
        { seed: 2 }
      )
      svc1b.id = 'svc-1b'
      svc1b.claim_id = 'clm-1'
      svc1b.encounter_id = 'enc-1'
      svc1b.dates.start = '2024-01-11T00:00:00Z'
      svc1b.dates.end = '2024-01-16T00:00:00Z'
      svc1b.payment.billed_amount = 256
      svc1b.payment.denied_amount = 167
      svc1b.payment.paid_amount = 28
      svc1b.payment.allowed_amount = 200

      // A second claim that doesn't contain the viewed service at all.
      const svc2 = createFixture(
        RecoveryTimelineDomain.validators.ClaimServiceHitSchema,
        { seed: 3 }
      )
      svc2.id = 'svc-2'
      svc2.claim_id = 'clm-2'
      svc2.encounter_id = 'enc-1'
      svc2.dates.start = '2024-01-20T00:00:00Z'
      svc2.dates.end = '2024-01-25T00:00:00Z'
      svc2.payment.billed_amount = 400
      svc2.payment.denied_amount = 300
      svc2.payment.paid_amount = 90

      const result = service.buildTimeline(
        [svc1a, svc1b, svc2],
        new Map(),
        'svc-1a'
      )

      const clm1 = result.claims.find(c => c.claimId === 'clm-1')
      const clm2 = result.claims.find(c => c.claimId === 'clm-2')

      expect(clm1).toBeDefined()
      expect(clm2).toBeDefined()
      if (!clm1 || !clm2) return

      // clm-1 marker reflects only svc-1a, not svc-1a + svc-1b.
      expect(clm1.billedAmount).toBe(75)
      expect(clm1.deniedAmount).toBe(75)
      expect(clm1.recoveredAmount).toBe(10)

      // clm-2 contains none of the viewed service, so its marker is zeroed.
      expect(clm2.billedAmount).toBe(0)
      expect(clm2.deniedAmount).toBe(0)
      expect(clm2.recoveredAmount).toBe(0)
    })

    it('keeps full-claim marker amounts when no service filter is applied', () => {
      const svc1a = createFixture(
        RecoveryTimelineDomain.validators.ClaimServiceHitSchema,
        { seed: 1 }
      )
      svc1a.id = 'svc-1a'
      svc1a.claim_id = 'clm-1'
      svc1a.encounter_id = 'enc-1'
      svc1a.dates.start = '2024-01-10T00:00:00Z'
      svc1a.dates.end = '2024-01-15T00:00:00Z'
      svc1a.payment.billed_amount = 75
      svc1a.payment.denied_amount = 75
      svc1a.payment.paid_amount = 10

      const svc1b = createFixture(
        RecoveryTimelineDomain.validators.ClaimServiceHitSchema,
        { seed: 2 }
      )
      svc1b.id = 'svc-1b'
      svc1b.claim_id = 'clm-1'
      svc1b.encounter_id = 'enc-1'
      svc1b.dates.start = '2024-01-11T00:00:00Z'
      svc1b.dates.end = '2024-01-16T00:00:00Z'
      svc1b.payment.billed_amount = 256
      svc1b.payment.denied_amount = 167
      svc1b.payment.paid_amount = 28

      const result = service.buildTimeline([svc1a, svc1b], new Map())

      expect(result.claims).toHaveLength(1)
      // Aggregate across both services in the claim.
      expect(result.claims[0].billedAmount).toBe(331)
      expect(result.claims[0].deniedAmount).toBe(242)
      expect(result.claims[0].recoveredAmount).toBe(38)
    })
  })

  // -------------------------------------------------------------------------

  describe('granularity selection', () => {
    it('returns "day" for ranges up to 90 days', () => {
      const svc = createFixture(
        RecoveryTimelineDomain.validators.ClaimServiceHitSchema
      )
      svc.dates.start = '2024-01-01T00:00:00Z'
      svc.dates.end = '2024-03-31T00:00:00Z'

      const result = service.buildTimeline([svc], new Map())

      expect(result.range.granularity).toBe('day')
    })

    it('returns "week" for ranges between 91 and 365 days', () => {
      const svc = createFixture(
        RecoveryTimelineDomain.validators.ClaimServiceHitSchema
      )
      svc.dates.start = '2024-01-01T00:00:00Z'
      svc.dates.end = '2024-10-01T00:00:00Z'

      const result = service.buildTimeline([svc], new Map())

      expect(result.range.granularity).toBe('week')
    })

    it('returns "month" for ranges over 365 days', () => {
      const svc = createFixture(
        RecoveryTimelineDomain.validators.ClaimServiceHitSchema
      )
      svc.dates.start = '2023-01-01T00:00:00Z'
      svc.dates.end = '2024-06-01T00:00:00Z'

      const result = service.buildTimeline([svc], new Map())

      expect(result.range.granularity).toBe('month')
    })
  })
})
