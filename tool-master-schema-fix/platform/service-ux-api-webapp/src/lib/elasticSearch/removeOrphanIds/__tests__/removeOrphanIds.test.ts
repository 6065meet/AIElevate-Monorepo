import type { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { removeOrphanIds } from '@/src/lib/elasticSearch/removeOrphanIds'
import { TestUtils } from '@/src/lib/tests/TestUtils'

const userContext: UserDomain.UserContext = {
  requestId: 'test-request-id',
  userId: 'test-user-id'
}

const createEsHit = (
  id: string,
  source: Record<string, unknown>,
  sort?: Array<string | number | null>
): CommonDomain.EsHit => ({
  _id: id,
  _index: 'test-index',
  _score: 1,
  _source: source,
  ...(sort ? { sort } : {})
})

const createSearchResults = (
  hits: CommonDomain.EsHit[]
): CommonDomain.EsSearchResults => ({
  hits: {
    total: { value: hits.length, relation: 'eq' },
    hits
  }
})

describe('removeOrphanIds', () => {
  const testEnvironment = TestUtils.createTestEnvironment()

  beforeEach(() => {
    testEnvironment.mockClear()
  })

  it('returns zero stats when source index has no documents', async () => {
    testEnvironment.spies.dataService
      .spyFor('searchRawDocuments')
      .mockResolvedValue(createSearchResults([]))

    const result = await removeOrphanIds({
      dataService: testEnvironment.dataService,
      userContext,
      from: {
        index: 'truepay_contracts',
        property: 'organization_ids',
        idProperty: 'id'
      },
      basedOn: {
        index: 'organizations',
        property: '_id'
      }
    })

    expect(result).toEqual({
      scanned_docs: 0,
      updated_docs: 0,
      failed_docs: 0,
      removed_reference_ids: 0
    })
    expect(
      testEnvironment.spies.dataService.spyFor('createOrUpdateDocument')
    ).not.toHaveBeenCalled()
  })

  it('removes orphan ids and updates document with hooks', async () => {
    const onDocumentUpdated = vi.fn()
    const onOrphanReferenceIdsDetected = vi.fn()
    const validateUpdatedSource = vi.fn(source => source)

    testEnvironment.spies.dataService
      .spyFor('searchRawDocuments')
      .mockResolvedValueOnce(
        createSearchResults([
          createEsHit('contract-1', {
            id: 'contract-1',
            organization_ids: ['org-1', 'org-2'],
            status: 'active'
          })
        ])
      )
      .mockResolvedValueOnce(
        createSearchResults([createEsHit('org-1', { id: 'org-1' })])
      )

    const result = await removeOrphanIds({
      dataService: testEnvironment.dataService,
      userContext,
      from: {
        index: 'truepay_contracts',
        property: 'organization_ids',
        idProperty: 'id'
      },
      basedOn: {
        index: 'organizations',
        property: '_id'
      },
      transformUpdatedSource: ({ source, validReferenceIds }) => ({
        ...source,
        organization_ids: validReferenceIds,
        transformed: true
      }),
      validateUpdatedSource,
      onDocumentUpdated,
      onOrphanReferenceIdsDetected
    })

    expect(result).toEqual({
      scanned_docs: 1,
      updated_docs: 1,
      failed_docs: 0,
      removed_reference_ids: 1
    })

    expect(
      testEnvironment.spies.dataService.spyFor('createOrUpdateDocument')
    ).toHaveBeenCalledWith(
      'truepay_contracts',
      'contract-1',
      expect.objectContaining({
        organization_ids: ['org-1'],
        transformed: true
      }),
      userContext.requestId,
      userContext.userId
    )
    expect(validateUpdatedSource).toHaveBeenCalledTimes(1)
    expect(onDocumentUpdated).toHaveBeenCalledWith(
      expect.objectContaining({
        sourceId: 'contract-1',
        removedReferenceIds: ['org-2']
      })
    )
    expect(onOrphanReferenceIdsDetected).toHaveBeenCalledWith(['org-2'])
  })

  it('batches reference lookup once per page', async () => {
    testEnvironment.spies.dataService
      .spyFor('searchRawDocuments')
      .mockResolvedValueOnce(
        createSearchResults([
          createEsHit('contract-1', {
            id: 'contract-1',
            organization_ids: ['org-1', 'org-2']
          }),
          createEsHit('contract-2', {
            id: 'contract-2',
            organization_ids: ['org-2', 'org-3']
          })
        ])
      )
      .mockResolvedValueOnce(
        createSearchResults([
          createEsHit('org-1', { id: 'org-1' }),
          createEsHit('org-3', { id: 'org-3' })
        ])
      )

    const result = await removeOrphanIds({
      dataService: testEnvironment.dataService,
      userContext,
      from: {
        index: 'truepay_contracts',
        property: 'organization_ids',
        idProperty: 'id'
      },
      basedOn: {
        index: 'organizations',
        property: '_id'
      }
    })

    expect(result).toEqual({
      scanned_docs: 2,
      updated_docs: 2,
      failed_docs: 0,
      removed_reference_ids: 2
    })

    expect(
      testEnvironment.spies.dataService.spyFor('searchRawDocuments')
    ).toHaveBeenCalledTimes(2)

    expect(
      testEnvironment.spies.dataService.spyFor('searchRawDocuments')
    ).toHaveBeenNthCalledWith(
      2,
      'organizations',
      {
        query: { ids: { values: ['org-1', 'org-2', 'org-3'] } },
        size: 3
      },
      userContext.requestId,
      userContext.userId
    )

    expect(
      testEnvironment.spies.dataService.spyFor('createOrUpdateDocument')
    ).toHaveBeenCalledTimes(2)
  })

  it('counts parse failures without failing whole run', async () => {
    testEnvironment.spies.dataService
      .spyFor('searchRawDocuments')
      .mockResolvedValueOnce(
        createSearchResults([
          createEsHit('contract-bad', {
            id: 'contract-bad',
            organization_ids: ['org-x'],
            failParsing: true
          }),
          createEsHit('contract-good', {
            id: 'contract-good',
            organization_ids: ['org-1', 'org-2']
          })
        ])
      )
      .mockResolvedValueOnce(
        createSearchResults([createEsHit('org-1', { id: 'org-1' })])
      )

    const result = await removeOrphanIds({
      dataService: testEnvironment.dataService,
      userContext,
      from: {
        index: 'truepay_contracts',
        property: 'organization_ids',
        idProperty: 'id'
      },
      basedOn: {
        index: 'organizations',
        property: '_id'
      },
      parseSource: source => {
        const typedSource = source as {
          failParsing?: boolean
        }

        if (typedSource.failParsing) {
          throw new Error('invalid source')
        }

        return source as Record<string, unknown>
      }
    })

    expect(result).toEqual({
      scanned_docs: 2,
      updated_docs: 1,
      failed_docs: 1,
      removed_reference_ids: 1
    })
  })

  it('uses search_after pagination when page is full', async () => {
    testEnvironment.spies.dataService
      .spyFor('searchRawDocuments')
      .mockResolvedValueOnce(
        createSearchResults([
          createEsHit(
            'contract-1',
            { id: 'contract-1', organization_ids: [] },
            ['contract-1']
          )
        ])
      )
      .mockResolvedValueOnce(createSearchResults([]))

    await removeOrphanIds({
      dataService: testEnvironment.dataService,
      userContext,
      from: {
        index: 'truepay_contracts',
        property: 'organization_ids',
        idProperty: 'id'
      },
      basedOn: {
        index: 'organizations',
        property: '_id'
      },
      pageSize: 1
    })

    expect(
      testEnvironment.spies.dataService.spyFor('searchRawDocuments')
    ).toHaveBeenNthCalledWith(
      2,
      'truepay_contracts',
      expect.objectContaining({ search_after: ['contract-1'] }),
      userContext.requestId,
      userContext.userId
    )
  })

  it('stops pagination when a full page has no sort values', async () => {
    testEnvironment.spies.dataService
      .spyFor('searchRawDocuments')
      .mockResolvedValueOnce(
        createSearchResults([
          createEsHit('contract-1', {
            id: 'contract-1',
            organization_ids: ['org-1']
          })
        ])
      )
      .mockResolvedValueOnce(
        createSearchResults([createEsHit('org-1', { id: 'org-1' })])
      )

    const result = await removeOrphanIds({
      dataService: testEnvironment.dataService,
      userContext,
      from: {
        index: 'truepay_contracts',
        property: 'organization_ids',
        idProperty: 'id'
      },
      basedOn: {
        index: 'organizations',
        property: '_id'
      },
      pageSize: 1
    })

    expect(result).toEqual({
      scanned_docs: 1,
      updated_docs: 0,
      failed_docs: 0,
      removed_reference_ids: 0
    })

    expect(
      testEnvironment.spies.dataService.spyFor('searchRawDocuments')
    ).toHaveBeenCalledTimes(2)
  })

  it('uses terms lookup when basedOn.property is not _id', async () => {
    testEnvironment.spies.dataService
      .spyFor('searchRawDocuments')
      .mockResolvedValueOnce(
        createSearchResults([
          createEsHit('contract-1', {
            id: 'contract-1',
            organization_codes: ['org-1', 'org-2']
          })
        ])
      )
      .mockResolvedValueOnce(
        createSearchResults([
          createEsHit('organization-doc-1', {
            code: 'org-1'
          })
        ])
      )

    const result = await removeOrphanIds({
      dataService: testEnvironment.dataService,
      userContext,
      from: {
        index: 'truepay_contracts',
        property: 'organization_codes',
        idProperty: 'id'
      },
      basedOn: {
        index: 'organizations',
        property: 'code'
      }
    })

    expect(result).toEqual({
      scanned_docs: 1,
      updated_docs: 1,
      failed_docs: 0,
      removed_reference_ids: 1
    })

    expect(
      testEnvironment.spies.dataService.spyFor('searchRawDocuments')
    ).toHaveBeenNthCalledWith(
      2,
      'organizations',
      {
        query: { terms: { code: ['org-1', 'org-2'] } },
        size: 2
      },
      userContext.requestId,
      userContext.userId
    )

    expect(
      testEnvironment.spies.dataService.spyFor('createOrUpdateDocument')
    ).toHaveBeenCalledWith(
      'truepay_contracts',
      'contract-1',
      expect.objectContaining({
        organization_codes: ['org-1']
      }),
      userContext.requestId,
      userContext.userId
    )
  })
})
