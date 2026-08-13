import {
  NOT_FOUND_REASON,
  NotFoundError
} from '@/library-common-resources/errors/exceptions'
import { Schemas } from '@/library-common-resources/schemas'
import { ClaimDomain } from '@/library-common-resources/validators/domains/Claim'
import { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { TestUtils } from '@/src/lib/tests/TestUtils'

// Minimal store-mode zip reader so tests can assert real archive contents
// without adding a decompression dependency. Mirrors the helper used by
// createZipArchiveStream's own tests (the archive is written in store mode).
async function streamToBuffer(stream: NodeJS.ReadableStream): Promise<Buffer> {
  const chunks: Buffer[] = []

  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
  }

  return Buffer.concat(chunks)
}

function extractStoredZipEntries(zipBuffer: Buffer): Map<string, Buffer> {
  const entries = new Map<string, Buffer>()
  let offset = 0

  while (offset + 30 <= zipBuffer.length) {
    const signature = zipBuffer.readUInt32LE(offset)

    if (signature !== 0x04034b50) {
      break
    }

    const size = zipBuffer.readUInt32LE(offset + 18)
    const filenameLength = zipBuffer.readUInt16LE(offset + 26)
    const extraLength = zipBuffer.readUInt16LE(offset + 28)

    const filenameStart = offset + 30
    const filenameEnd = filenameStart + filenameLength
    const filename = zipBuffer.toString('utf8', filenameStart, filenameEnd)

    const contentStart = filenameEnd + extraLength
    const contentEnd = contentStart + size
    entries.set(filename, zipBuffer.subarray(contentStart, contentEnd))

    offset = contentEnd
  }

  return entries
}

describe('ClaimEdiService', () => {
  const { createFixture } = TestUtils
  const testEnvironment = TestUtils.createTestEnvironment()
  const service = testEnvironment.claimEdiService
  const claimsIndex = testEnvironment.appConfigEntity.getEsIndex('claims')

  const requestId = 'req-123'
  const userId = 'user-123'

  // The download is scoped both to the user's accessible organizations
  // (authorization boundary, resolved via getOrganizationList) and to the single
  // requested org. These are the two terms filters every read must carry.
  const accessibleScopeFilter = {
    terms: { organization_id: ['org-1', 'org-2'] }
  }
  const requestedScopeFilter = { terms: { organization_id: ['org-1'] } }
  const expectedScopeFilters = [accessibleScopeFilter, requestedScopeFilter]

  // Stubs the user's accessible organizations (context-aware authorization
  // boundary) with deterministic ids so scope filters are predictable.
  const mockAccessibleOrgs = (ids: string[]) => {
    const template = createFixture(
      OrganizationDomain.validators.OrganizationSchema
    )

    testEnvironment.spies.organizationsController
      .spyFor('getOrganizationList')
      .mockResolvedValue({ docs: ids.map(id => ({ ...template, id })) })
  }

  beforeEach(() => {
    testEnvironment.logger.level = 'silent'
    testEnvironment.mockClear()
    vi.clearAllMocks()

    mockAccessibleOrgs(['org-1', 'org-2'])
  })

  // Builds a claim whose business id differs from its Elasticsearch document id,
  // and (optionally) carries a rendered 837 EDI payload.
  const buildClaim = (businessId: string, ediContent?: string) => {
    const claim = createFixture(ClaimDomain.validators.ClaimSchema)
    claim.id = businessId

    if (ediContent === undefined) {
      claim.recommendation = undefined
    } else {
      const recommendation = createFixture(
        Schemas.validators.claimRecommendation
      )
      recommendation.x12_837 = ediContent
      claim.recommendation = recommendation
    }

    return claim
  }

  describe('getBulkClaimEdiArchiveByEncounter', () => {
    it('fetches claim documents by Elasticsearch _id, not the business id (AI-14165)', async () => {
      // Encounter search returns the business id in _source.id while the document
      // is keyed by a different _id. The gateway only resolves by _id.
      testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValue({
          hits: {
            hits: [{ _id: 'es-doc-1', _source: { id: '2406485' } }]
          }
        })

      const claim = buildClaim('2406485', 'EDI-837-CONTENT')

      // Faithful gateway behaviour: only the real _id resolves through the
      // org-scoped fetch; the business id does not.
      testEnvironment.spies.dataService
        .spyFor('getScopedDocumentSource')
        .mockImplementation(async (_index: string, docId: string) => {
          if (docId === 'es-doc-1') {
            return claim
          }

          return null
        })

      const result = await service.getBulkClaimEdiArchiveByEncounter(
        '4612789',
        { organizationId: 'org-1', includeManifest: true },
        requestId,
        userId
      )

      const entries = extractStoredZipEntries(
        await streamToBuffer(result.content)
      )
      const manifest = JSON.parse(
        entries.get('manifest.json')?.toString() ?? '{}'
      )

      // The fix: lookup happens with the document _id, never the business id.
      expect(
        testEnvironment.spies.dataService.spyFor('getScopedDocumentSource')
      ).toHaveBeenCalledWith(
        claimsIndex,
        'es-doc-1',
        expectedScopeFilters,
        requestId,
        userId
      )
      expect(
        testEnvironment.spies.dataService.spyFor('getScopedDocumentSource')
      ).not.toHaveBeenCalledWith(
        claimsIndex,
        '2406485',
        expect.anything(),
        requestId,
        userId
      )

      // The claim's EDI file is present and the manifest reports full success.
      expect(entries.get('Claim_2406485.edi')?.toString()).toBe(
        'EDI-837-CONTENT'
      )
      expect(manifest.claimsSucceeded).toBe(1)
      expect(manifest.claimsFailed).toBe(0)
      expect(manifest.errors).toEqual([])
    })

    it('reports the business claim id (not the _id) for genuine failures in the manifest', async () => {
      testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValue({
          hits: {
            hits: [{ _id: 'es-doc-1', _source: { id: '2406485' } }]
          }
        })

      // Document resolves, but has no 837 payload -> getClaimEDIBuffer throws.
      testEnvironment.spies.dataService
        .spyFor('getScopedDocumentSource')
        .mockResolvedValue(buildClaim('2406485', undefined))

      const result = await service.getBulkClaimEdiArchiveByEncounter(
        '4612789',
        { organizationId: 'org-1', includeManifest: true },
        requestId,
        userId
      )

      const entries = extractStoredZipEntries(
        await streamToBuffer(result.content)
      )
      const manifest = JSON.parse(
        entries.get('manifest.json')?.toString() ?? '{}'
      )

      expect(entries.has('Claim_2406485.edi')).toBe(false)
      expect(manifest.claimsSucceeded).toBe(0)
      expect(manifest.claimsFailed).toBe(1)
      expect(manifest.errors).toEqual([
        { claimId: '2406485', message: 'EDI file not found for this claim' }
      ])
    })

    it('throws a no_edi_content NotFoundError (-> 204 at the route) when the encounter has no claims', async () => {
      testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValue({ hits: { hits: [] } })

      const error = await service
        .getBulkClaimEdiArchiveByEncounter(
          '4612789',
          { organizationId: 'org-1', includeManifest: true },
          requestId,
          userId
        )
        .catch((e: unknown) => e)

      // The route relies on this reason to answer 204 instead of 404.
      expect(error).toBeInstanceOf(NotFoundError)
      expect((error as NotFoundError).message).toBe(
        'No claims found for encounter 4612789'
      )
      expect((error as NotFoundError).reason).toBe(
        NOT_FOUND_REASON.noEdiContent
      )
    })

    it('scopes the encounter claims search to the requested organization (encounter ids are not globally unique)', async () => {
      const searchSpy = testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValue({
          hits: {
            hits: [{ _id: 'es-doc-1', _source: { id: '2406485' } }]
          }
        })

      testEnvironment.spies.dataService
        .spyFor('getScopedDocumentSource')
        .mockResolvedValue(buildClaim('2406485', 'EDI-837-CONTENT'))

      await service.getBulkClaimEdiArchiveByEncounter(
        '4612789',
        { organizationId: 'org-1', includeManifest: true },
        requestId,
        userId
      )

      // The encounter search must filter on the owning organization in addition
      // to the encounter id, so a shared encounter id can't pull other orgs'
      // claims (and EDI files) into the archive.
      const query = searchSpy.mock.calls[0]?.[1] as {
        query: { bool: { filter: unknown[] } }
      }
      expect(query.query.bool.filter).toEqual(
        expect.arrayContaining([
          { term: { 'encounter.id': '4612789' } },
          accessibleScopeFilter,
          requestedScopeFilter
        ])
      )

      // Each per-claim EDI fetch is org-scoped too (defense in depth): the
      // scoped fetch path is used rather than the unscoped getDocument.
      expect(
        testEnvironment.spies.dataService.spyFor('getScopedDocumentSource')
      ).toHaveBeenCalledWith(
        claimsIndex,
        'es-doc-1',
        expectedScopeFilters,
        requestId,
        userId
      )
    })

    it('reads as not found (-> 204, never another tenant) when the requested org is not accessible to the user', async () => {
      // The user can see org-2 only; the request asks for org-1. The accessible
      // boundary and the requested-org filter intersect to nothing, so the
      // search returns no claims and the encounter reads as not found.
      mockAccessibleOrgs(['org-2'])

      const searchSpy = testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValue({ hits: { hits: [] } })

      const error = await service
        .getBulkClaimEdiArchiveByEncounter(
          '4612789',
          { organizationId: 'org-1', includeManifest: true },
          requestId,
          userId
        )
        .catch((e: unknown) => e)

      // Same no_edi_content signal as an orphan encounter, so the inaccessible
      // org is indistinguishable from "nothing to download" -> 204, no leak.
      expect(error).toBeInstanceOf(NotFoundError)
      expect((error as NotFoundError).reason).toBe(
        NOT_FOUND_REASON.noEdiContent
      )

      // The search is constrained by both the accessible-org boundary (org-2)
      // and the requested org (org-1); ES intersects them to an empty result.
      const query = searchSpy.mock.calls[0]?.[1] as {
        query: { bool: { filter: unknown[] } }
      }
      expect(query.query.bool.filter).toEqual(
        expect.arrayContaining([
          { terms: { organization_id: ['org-2'] } },
          { terms: { organization_id: ['org-1'] } }
        ])
      )
    })
  })
})
