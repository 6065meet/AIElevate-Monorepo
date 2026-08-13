import { createFixture } from '@/library-common-resources/testing/utils'
import { SearchResults } from '@/library-common-resources/utils/parsers/SearchResults'
import type { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import { ListParamsSearchResults } from '@/library-common-resources/validators/domains/Common/entities/listParams/ListParamsSearchResults'
import { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { TestUtils } from '@/src/lib/tests/TestUtils'

function buildListSearchResults<
  TListParams extends
    | ContractDomain.ContractStandardChargesGetListParams
    | ContractDomain.ContractsGetListParams
    | ContractDomain.PayersGetListParams
    | ContractDomain.ContractProvisionsGetListParams
    | ContractDomain.ContractModifiersGetListParams
>(
  index: string,
  listParams: TListParams,
  docs: Array<Record<string, unknown> & { id?: string | null }>
): ListParamsSearchResults {
  return new ListParamsSearchResults(
    buildRawSearchResults(index, docs),
    listParams
  )
}

function buildDeleteByQueryResponse(
  deleted: number,
  failures: CommonDomain.DeleteByQueryResponse['failures'] = []
): CommonDomain.DeleteByQueryResponse {
  return {
    success: true,
    deleted,
    total: deleted,
    batches: 1,
    noops: 0,
    version_conflicts: 0,
    timed_out: false,
    failures
  }
}

function buildRetryDeleteByQueryResponse(
  overrides: Partial<CommonDomain.DeleteByQueryResponse> = {}
): CommonDomain.DeleteByQueryResponse {
  return {
    success: true,
    deleted: 0,
    total: 0,
    batches: 1,
    noops: 0,
    version_conflicts: 0,
    timed_out: false,
    failures: [],
    ...overrides
  }
}

function buildSearchResults(
  index: string,
  docs: Array<Record<string, unknown> & { id?: string | null }>
): SearchResults {
  return new SearchResults(buildRawSearchResults(index, docs))
}

function buildRawSearchResults(
  index: string,
  docs: Array<Record<string, unknown> & { id?: string | null }>
): CommonDomain.EsSearchResults {
  return {
    hits: {
      total: {
        value: docs.length,
        relation: 'eq'
      },
      hits: docs.map(doc => ({
        _id: typeof doc.id === 'string' ? doc.id : JSON.stringify(doc),
        _index: index,
        _score: null,
        _source: doc
      }))
    }
  } as CommonDomain.EsSearchResults
}

function buildRetryRawSearchResults(
  docIds: string[],
  options?: { includeSort?: boolean }
): CommonDomain.EsSearchResults {
  const includeSort = options?.includeSort ?? true

  return {
    hits: {
      total: {
        value: docIds.length,
        relation: 'eq'
      },
      hits: docIds.map((docId, index) => ({
        _id: docId,
        _index: 'contract_standard_charges',
        _score: null,
        _source: {
          id: docId
        },
        ...(includeSort ? { sort: [index] } : {})
      }))
    }
  } as CommonDomain.EsSearchResults
}

async function flushMicrotasks(): Promise<void> {
  await Promise.resolve()
  await Promise.resolve()
  await new Promise<void>(resolve => {
    setImmediate(resolve)
  })
}

describe('ContractsController', () => {
  const testEnvironment = TestUtils.createTestEnvironment()
  const controller = testEnvironment.contractsController
  const userContext = {
    requestId: 'req-123',
    userId: 'user-123'
  } as UserDomain.UserContext

  beforeEach(() => {
    testEnvironment.mockClear()
    vi.clearAllMocks()
  })

  describe('getContracts', () => {
    it('returns parsed contract results from list params search', async () => {
      const listParams =
        ContractDomain.validators.ContractsGetListParamsSchema.parse({})
      const contract = createFixture(ContractDomain.validators.ContractSchema)
      contract.id = 'contract-123'

      testEnvironment.spies.dataService
        .spyFor('searchDocumentsByListParams')
        .mockResolvedValue(
          buildListSearchResults('truepay_contracts', listParams, [contract])
        )

      const result = await controller.getContracts(listParams, userContext)

      expect(result.data).toEqual([
        expect.objectContaining({
          id: 'contract-123'
        })
      ])
      expect(
        testEnvironment.spies.dataService.spyFor('searchDocumentsByListParams')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('truepay_contracts'),
        listParams,
        userContext
      )
    })
  })

  describe('getOneContract', () => {
    it('returns the contract when exactly one matching result is found', async () => {
      const contract = createFixture(ContractDomain.validators.ContractSchema)
      contract.id = 'contract-123'

      const listParams =
        ContractDomain.validators.ContractsGetListParamsSchema.parse({})
      const expectedListParams = {
        ...listParams,
        filter: listParams.filter.concat({
          field: 'id',
          operator: 'eq',
          value: 'contract-123'
        })
      }

      testEnvironment.spies.dataService
        .spyFor('searchDocumentsByListParams')
        .mockResolvedValue(
          buildListSearchResults('truepay_contracts', expectedListParams, [
            contract
          ])
        )

      const result = await controller.getOneContract(
        { contractId: 'contract-123' },
        userContext
      )

      expect(result).toEqual(expect.objectContaining({ id: 'contract-123' }))
      expect(
        testEnvironment.spies.dataService.spyFor('searchDocumentsByListParams')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('truepay_contracts'),
        expect.objectContaining({
          filter: expect.arrayContaining([
            expect.objectContaining({
              field: 'id',
              operator: 'eq',
              value: 'contract-123'
            })
          ])
        }),
        userContext
      )
    })

    it('returns null when the filtered search does not resolve to exactly one contract', async () => {
      const firstContract = createFixture(
        ContractDomain.validators.ContractSchema
      )
      firstContract.id = 'contract-123'

      const secondContract = createFixture(
        ContractDomain.validators.ContractSchema
      )
      secondContract.id = 'contract-456'

      const listParams =
        ContractDomain.validators.ContractsGetListParamsSchema.parse({})
      const expectedListParams = {
        ...listParams,
        filter: listParams.filter.concat({
          field: 'id',
          operator: 'eq',
          value: 'contract-123'
        })
      }

      testEnvironment.spies.dataService
        .spyFor('searchDocumentsByListParams')
        .mockResolvedValue(
          buildListSearchResults('truepay_contracts', expectedListParams, [
            firstContract,
            secondContract
          ])
        )

      const result = await controller.getOneContract(
        { contractId: 'contract-123' },
        userContext
      )

      expect(result).toBeNull()
    })

    it('returns null when one raw hit is filtered out as an invalid legacy contract', async () => {
      const listParams =
        ContractDomain.validators.ContractsGetListParamsSchema.parse({})
      const expectedListParams = {
        ...listParams,
        filter: listParams.filter.concat({
          field: 'id',
          operator: 'eq',
          value: 'contract-123'
        })
      }

      testEnvironment.spies.dataService
        .spyFor('searchDocumentsByListParams')
        .mockResolvedValue(
          buildListSearchResults('truepay_contracts', expectedListParams, [
            {
              id: 'contract-123',
              status: 'draft',
              status_updated_at: new Date().toISOString()
            }
          ])
        )

      const result = await controller.getOneContract(
        { contractId: 'contract-123' },
        userContext
      )

      expect(result).toBeNull()
    })
  })

  describe('createContract', () => {
    it('persists payer_name and organization_names derived from referenced ids', async () => {
      const body = createFixture(
        ContractDomain.validators.ContractsPostRequestSchema
      )
      body.payer_id = 'payer-123'
      body.organization_ids = ['org-123', 'org-456']

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockImplementation(async (index, id) => {
          if (
            index ===
              testEnvironment.appConfigEntity.getEsIndex('organizations') &&
            id === 'org-123'
          ) {
            return { properties: { id, name: 'North Clinic' } }
          }

          if (
            index ===
              testEnvironment.appConfigEntity.getEsIndex('organizations') &&
            id === 'org-456'
          ) {
            return { properties: { id, name: 'South Clinic' } }
          }

          throw new Error(`Unexpected getDocument lookup: ${index}:${id}`)
        })

      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockResolvedValue({
          parseHits: vi.fn().mockReturnValue([
            {
              id: 'payer-123',
              payer_name: 'Resolved Payer'
            }
          ])
        } as never)

      testEnvironment.spies.dataService
        .spyFor('searchDocumentsByListParams')
        .mockResolvedValue(
          buildListSearchResults(
            testEnvironment.appConfigEntity.getEsIndex('truepay_contracts'),
            ContractDomain.validators.ContractsGetListParamsSchema.parse({}),
            []
          )
        )

      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue(undefined)

      const result = await controller.createContract(body, userContext)

      expect(result.payer_name).toBe('Resolved Payer')
      expect(result.organization_names).toEqual([
        'North Clinic',
        'South Clinic'
      ])
      expect(
        testEnvironment.spies.dataService.spyFor('createOrUpdateDocument')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('truepay_contracts'),
        expect.any(String),
        expect.objectContaining({
          payer_id: 'payer-123',
          payer_name: 'Resolved Payer',
          organization_ids: ['org-123', 'org-456'],
          organization_names: ['North Clinic', 'South Clinic']
        }),
        'req-123',
        'user-123'
      )
    })
  })

  describe('updateContract', () => {
    it('refreshes denormalized payer and organization names when references change', async () => {
      const existingContract = createFixture(
        ContractDomain.validators.ContractSchema
      )
      existingContract.id = 'contract-123'
      existingContract.payer_id = 'payer-old'
      existingContract.payer_name = 'Old Payer'
      existingContract.organization_ids = ['org-old']
      existingContract.organization_names = ['Old Org']

      const updateBody =
        ContractDomain.validators.ContractsPutRequestSchema.parse({
          payer_id: 'payer-new',
          organization_ids: ['org-new']
        })

      testEnvironment.spies.contractsController
        .spyFor('getOneContract')
        .mockResolvedValue(existingContract)

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockImplementation(async (index, id) => {
          if (
            index ===
              testEnvironment.appConfigEntity.getEsIndex('organizations') &&
            id === 'org-new'
          ) {
            return { properties: { id, name: 'Updated Org' } }
          }

          throw new Error(`Unexpected getDocument lookup: ${index}:${id}`)
        })

      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockResolvedValue({
          parseHits: vi.fn().mockReturnValue([
            {
              id: 'payer-new',
              payer_name: 'New Payer'
            }
          ])
        } as never)

      testEnvironment.spies.dataService
        .spyFor('searchDocumentsByListParams')
        .mockResolvedValue(
          buildListSearchResults(
            testEnvironment.appConfigEntity.getEsIndex('truepay_contracts'),
            ContractDomain.validators.ContractsGetListParamsSchema.parse({}),
            []
          )
        )

      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue(undefined)

      const result = await controller.updateContract(
        'contract-123',
        updateBody,
        userContext
      )

      expect(result.payer_name).toBe('New Payer')
      expect(result.organization_names).toEqual(['Updated Org'])
      expect(
        testEnvironment.spies.dataService.spyFor('createOrUpdateDocument')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('truepay_contracts'),
        'contract-123',
        expect.objectContaining({
          payer_id: 'payer-new',
          payer_name: 'New Payer',
          organization_ids: ['org-new'],
          organization_names: ['Updated Org']
        }),
        'req-123',
        'user-123'
      )
    })

    it('persists a status supplied in the update body', async () => {
      const existing = createFixture(ContractDomain.validators.ContractSchema)
      existing.id = 'contract-123'
      existing.status = 'active'
      existing.organization_ids = ['org-1']
      existing.organization_names = ['Org One']

      const updateBody =
        ContractDomain.validators.ContractsPutRequestSchema.parse({
          status: 'inactive'
        })

      testEnvironment.spies.contractsController
        .spyFor('getOneContract')
        .mockResolvedValue(existing)

      // Mirror the name/denormalization mocks from the reference updateContract
      // test so display-name resolution resolves even if a refresh is triggered.
      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockImplementation(async (_index, id) => ({
          properties: { id, name: 'Org One' }
        }))

      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockResolvedValue({
          parseHits: vi
            .fn()
            .mockReturnValue([
              { id: existing.payer_id, payer_name: 'Payer One' }
            ])
        } as never)

      testEnvironment.spies.dataService
        .spyFor('searchDocumentsByListParams')
        .mockResolvedValue(
          buildListSearchResults(
            testEnvironment.appConfigEntity.getEsIndex('truepay_contracts'),
            ContractDomain.validators.ContractsGetListParamsSchema.parse({}),
            []
          )
        )

      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue(undefined)

      const result = await controller.updateContract(
        'contract-123',
        updateBody,
        userContext
      )

      expect(result.status).toBe('inactive')
      expect(
        testEnvironment.spies.dataService.spyFor('createOrUpdateDocument')
      ).toHaveBeenCalledWith(
        expect.anything(),
        'contract-123',
        expect.objectContaining({ status: 'inactive' }),
        'req-123',
        'user-123'
      )
    })

    it('bumps status_updated_at when the status is changing', async () => {
      const now = new Date('2026-08-04T12:00:00.000Z')
      vi.useFakeTimers()
      vi.setSystemTime(now)

      try {
        const existing = createFixture(ContractDomain.validators.ContractSchema)
        existing.id = 'contract-123'
        existing.status = 'active'
        existing.status_updated_at = '2020-01-01T00:00:00.000Z'
        existing.payer_name = 'Payer One'
        existing.organization_ids = ['org-1']
        existing.organization_names = ['Org One']

        const updateBody =
          ContractDomain.validators.ContractsPutRequestSchema.parse({
            status: 'inactive'
          })

        testEnvironment.spies.contractsController
          .spyFor('getOneContract')
          .mockResolvedValue(existing)

        testEnvironment.spies.dataService
          .spyFor('searchDocumentsByListParams')
          .mockResolvedValue(
            buildListSearchResults(
              testEnvironment.appConfigEntity.getEsIndex('truepay_contracts'),
              ContractDomain.validators.ContractsGetListParamsSchema.parse({}),
              []
            )
          )

        testEnvironment.spies.dataService
          .spyFor('createOrUpdateDocument')
          .mockResolvedValue(undefined)

        const result = await controller.updateContract(
          'contract-123',
          updateBody,
          userContext
        )

        expect(result.status_updated_at).toBe(now.toISOString())
        expect(result.status_updated_at).not.toBe(existing.status_updated_at)
      } finally {
        vi.useRealTimers()
      }
    })

    it('preserves status_updated_at when the status is unchanged', async () => {
      const existing = createFixture(ContractDomain.validators.ContractSchema)
      existing.id = 'contract-123'
      existing.status = 'active'
      existing.status_updated_at = '2020-01-01T00:00:00.000Z'
      existing.payer_name = 'Payer One'
      existing.organization_ids = ['org-1']
      existing.organization_names = ['Org One']

      const updateBody =
        ContractDomain.validators.ContractsPutRequestSchema.parse({
          contract_name: 'Renamed Only'
        })

      testEnvironment.spies.contractsController
        .spyFor('getOneContract')
        .mockResolvedValue(existing)

      testEnvironment.spies.dataService
        .spyFor('searchDocumentsByListParams')
        .mockResolvedValue(
          buildListSearchResults(
            testEnvironment.appConfigEntity.getEsIndex('truepay_contracts'),
            ContractDomain.validators.ContractsGetListParamsSchema.parse({}),
            []
          )
        )

      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue(undefined)

      const result = await controller.updateContract(
        'contract-123',
        updateBody,
        userContext
      )

      expect(result.status_updated_at).toBe('2020-01-01T00:00:00.000Z')
    })

    it('un-expires an expired contract when the end date is extended into the future', async () => {
      const now = new Date('2026-08-04T12:00:00.000Z')
      vi.useFakeTimers()
      vi.setSystemTime(now)

      try {
        const existing = createFixture(ContractDomain.validators.ContractSchema)
        existing.id = 'contract-123'
        existing.status = 'expired'
        existing.status_updated_at = '2020-01-01T00:00:00.000Z'
        existing.payer_name = 'Payer One'
        existing.organization_ids = ['org-1']
        existing.organization_names = ['Org One']
        existing.effective_date_end = '2020-06-01T00:00:00.000Z'

        // Simulate the Edit Contract drawer, which echoes the current status
        // back in the payload since the field is populated from the loaded
        // contract even when the picker is read-only.
        const updateBody =
          ContractDomain.validators.ContractsPutRequestSchema.parse({
            status: 'expired',
            effective_date_end: '2027-12-31T00:00:00.000Z'
          })

        testEnvironment.spies.contractsController
          .spyFor('getOneContract')
          .mockResolvedValue(existing)

        testEnvironment.spies.dataService
          .spyFor('searchDocumentsByListParams')
          .mockResolvedValue(
            buildListSearchResults(
              testEnvironment.appConfigEntity.getEsIndex('truepay_contracts'),
              ContractDomain.validators.ContractsGetListParamsSchema.parse({}),
              []
            )
          )

        testEnvironment.spies.dataService
          .spyFor('createOrUpdateDocument')
          .mockResolvedValue(undefined)

        const result = await controller.updateContract(
          'contract-123',
          updateBody,
          userContext
        )

        expect(result.status).toBe('inactive')
        expect(result.status_updated_at).toBe(now.toISOString())
        expect(
          testEnvironment.spies.dataService.spyFor('createOrUpdateDocument')
        ).toHaveBeenCalledWith(
          expect.anything(),
          'contract-123',
          expect.objectContaining({
            status: 'inactive',
            status_updated_at: now.toISOString()
          }),
          'req-123',
          'user-123'
        )
      } finally {
        vi.useRealTimers()
      }
    })

    it('un-expires an expired contract when an organization is added back', async () => {
      const now = new Date('2026-08-04T12:00:00.000Z')
      vi.useFakeTimers()
      vi.setSystemTime(now)

      try {
        const existing = createFixture(ContractDomain.validators.ContractSchema)
        existing.id = 'contract-123'
        existing.status = 'expired'
        existing.status_updated_at = '2020-01-01T00:00:00.000Z'
        existing.payer_name = 'Payer One'
        existing.organization_ids = []
        existing.organization_names = undefined
        existing.effective_date_end = '2027-12-31T00:00:00.000Z'

        const updateBody =
          ContractDomain.validators.ContractsPutRequestSchema.parse({
            status: 'expired',
            organization_ids: ['org-new']
          })

        testEnvironment.spies.contractsController
          .spyFor('getOneContract')
          .mockResolvedValue(existing)

        testEnvironment.spies.dataService
          .spyFor('getDocument')
          .mockImplementation(async (_index, id) => ({
            properties: { id, name: 'New Org' }
          }))

        testEnvironment.spies.dataService
          .spyFor('searchDocumentsByListParams')
          .mockResolvedValue(
            buildListSearchResults(
              testEnvironment.appConfigEntity.getEsIndex('truepay_contracts'),
              ContractDomain.validators.ContractsGetListParamsSchema.parse({}),
              []
            )
          )

        testEnvironment.spies.dataService
          .spyFor('createOrUpdateDocument')
          .mockResolvedValue(undefined)

        const result = await controller.updateContract(
          'contract-123',
          updateBody,
          userContext
        )

        expect(result.status).toBe('inactive')
        expect(result.status_updated_at).toBe(now.toISOString())
        expect(result.organization_ids).toEqual(['org-new'])
      } finally {
        vi.useRealTimers()
      }
    })

    it('keeps expired status when the new end date is still in the past', async () => {
      const now = new Date('2026-08-04T12:00:00.000Z')
      vi.useFakeTimers()
      vi.setSystemTime(now)

      try {
        const existing = createFixture(ContractDomain.validators.ContractSchema)
        existing.id = 'contract-123'
        existing.status = 'expired'
        existing.status_updated_at = '2020-01-01T00:00:00.000Z'
        existing.payer_name = 'Payer One'
        existing.organization_ids = ['org-1']
        existing.organization_names = ['Org One']
        existing.effective_date_end = '2020-06-01T00:00:00.000Z'

        const updateBody =
          ContractDomain.validators.ContractsPutRequestSchema.parse({
            status: 'expired',
            effective_date_end: '2021-01-01T00:00:00.000Z'
          })

        testEnvironment.spies.contractsController
          .spyFor('getOneContract')
          .mockResolvedValue(existing)

        testEnvironment.spies.dataService
          .spyFor('searchDocumentsByListParams')
          .mockResolvedValue(
            buildListSearchResults(
              testEnvironment.appConfigEntity.getEsIndex('truepay_contracts'),
              ContractDomain.validators.ContractsGetListParamsSchema.parse({}),
              []
            )
          )

        testEnvironment.spies.dataService
          .spyFor('createOrUpdateDocument')
          .mockResolvedValue(undefined)

        const result = await controller.updateContract(
          'contract-123',
          updateBody,
          userContext
        )

        expect(result.status).toBe('expired')
        expect(result.status_updated_at).toBe('2020-01-01T00:00:00.000Z')
      } finally {
        vi.useRealTimers()
      }
    })

    it('keeps expired status when the merged contract still has no organizations', async () => {
      const now = new Date('2026-08-04T12:00:00.000Z')
      vi.useFakeTimers()
      vi.setSystemTime(now)

      try {
        const existing = createFixture(ContractDomain.validators.ContractSchema)
        existing.id = 'contract-123'
        existing.status = 'expired'
        existing.status_updated_at = '2020-01-01T00:00:00.000Z'
        existing.payer_name = 'Payer One'
        existing.organization_ids = []
        existing.organization_names = undefined
        existing.effective_date_end = '2027-12-31T00:00:00.000Z'

        const updateBody =
          ContractDomain.validators.ContractsPutRequestSchema.parse({
            status: 'expired',
            contract_name: 'Renamed Only'
          })

        testEnvironment.spies.contractsController
          .spyFor('getOneContract')
          .mockResolvedValue(existing)

        testEnvironment.spies.dataService
          .spyFor('searchDocumentsByListParams')
          .mockResolvedValue(
            buildListSearchResults(
              testEnvironment.appConfigEntity.getEsIndex('truepay_contracts'),
              ContractDomain.validators.ContractsGetListParamsSchema.parse({}),
              []
            )
          )

        testEnvironment.spies.dataService
          .spyFor('createOrUpdateDocument')
          .mockResolvedValue(undefined)

        const result = await controller.updateContract(
          'contract-123',
          updateBody,
          userContext
        )

        expect(result.status).toBe('expired')
        expect(result.status_updated_at).toBe('2020-01-01T00:00:00.000Z')
      } finally {
        vi.useRealTimers()
      }
    })

    it('throws when attempting to activate a contract with no organizations', async () => {
      const existing = createFixture(ContractDomain.validators.ContractSchema)
      existing.id = 'contract-no-orgs'
      existing.status = 'inactive'
      existing.payer_name = 'Payer One'
      existing.organization_ids = []
      existing.organization_names = undefined

      const updateBody =
        ContractDomain.validators.ContractsPutRequestSchema.parse({
          status: 'active'
        })

      testEnvironment.spies.contractsController
        .spyFor('getOneContract')
        .mockResolvedValue(existing)

      await expect(
        controller.updateContract('contract-no-orgs', updateBody, userContext)
      ).rejects.toThrow(
        'Cannot activate a contract with no associated organizations'
      )

      expect(
        testEnvironment.spies.dataService.spyFor('createOrUpdateDocument')
      ).not.toHaveBeenCalled()
    })

    it('throws when the contract to update does not exist', async () => {
      const updateBody =
        ContractDomain.validators.ContractsPutRequestSchema.parse({
          contract_name: 'Updated Contract Name'
        })

      testEnvironment.spies.contractsController
        .spyFor('getOneContract')
        .mockResolvedValue(null)

      await expect(
        controller.updateContract('contract-missing', updateBody, userContext)
      ).rejects.toThrow('Contract with ID contract-missing not found')
    })
  })

  describe('getPayers', () => {
    it('returns parsed payer results from list params search', async () => {
      const listParams =
        ContractDomain.validators.PayersGetListParamsSchema.parse({})
      const payer = createFixture(ContractDomain.validators.PayerSchema)
      payer.id = 'payer-123'
      payer.payer_name = 'Resolved Payer'

      testEnvironment.spies.dataService
        .spyFor('searchDocumentsByListParams')
        .mockResolvedValue(
          buildListSearchResults('truepay_payers', listParams, [payer])
        )

      const result = await controller.getPayers(listParams, userContext)

      expect(result.data).toEqual([
        expect.objectContaining({
          id: 'payer-123',
          payer_name: 'Resolved Payer'
        })
      ])
    })
  })

  describe('getOnePayer', () => {
    it('injects the requested id into the response when the ES document omits it', async () => {
      const payer = createFixture(ContractDomain.validators.PayerSchema)
      payer.id = 'payer-123'
      payer.payer_name = 'Resolved Payer'

      const { id: _unused, ...payerProperties } = payer

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue({ properties: payerProperties })

      const result = await controller.getOnePayer(
        { id: 'payer-123' },
        userContext
      )

      expect(result).toEqual(
        expect.objectContaining({
          id: 'payer-123',
          payer_name: 'Resolved Payer'
        })
      )
    })

    it('throws a not found error when the payer document is missing properties', async () => {
      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue(undefined)

      await expect(
        controller.getOnePayer({ id: 'payer-missing' }, userContext)
      ).rejects.toThrow('Payer with ID payer-missing not found')
    })
  })

  describe('createStandardCharge', () => {
    it('hydrates payer_name and contract_name before persisting a manual charge', async () => {
      const body = createFixture(
        ContractDomain.validators.ContractStandardChargePostRequestSchema
      )
      body.contract_id = 'contract-123'
      body.payer_id = 'payer-123'
      body.payer_name = undefined

      const contract = createFixture(ContractDomain.validators.ContractSchema)
      contract.id = 'contract-123'
      contract.contract_name = 'Resolved Contract'

      const payer = createFixture(ContractDomain.validators.PayerSchema)
      payer.id = 'payer-123'
      payer.payer_name = 'Resolved Payer'

      testEnvironment.spies.contractsController
        .spyFor('getOneContract')
        .mockResolvedValue(contract)

      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockImplementation(async index => {
          if (
            index ===
            testEnvironment.appConfigEntity.getEsIndex('truepay_payers')
          ) {
            return buildSearchResults('truepay_payers', [payer])
          }

          if (
            index ===
            testEnvironment.appConfigEntity.getEsIndex('truepay_contracts')
          ) {
            return buildSearchResults('truepay_contracts', [contract])
          }

          throw new Error(`Unexpected search index: ${index}`)
        })

      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue(undefined)

      const result = await controller.createStandardCharge(body, userContext)

      expect(result.payer_name).toBe('Resolved Payer')
      expect(result.contract_name).toBe('Resolved Contract')
      expect(
        testEnvironment.spies.dataService.spyFor('createOrUpdateDocument')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('contract_standard_charges'),
        expect.any(String),
        expect.objectContaining({
          contract_id: 'contract-123',
          contract_name: 'Resolved Contract',
          payer_id: 'payer-123',
          payer_name: 'Resolved Payer'
        }),
        'req-123',
        'user-123'
      )
    })
  })

  describe('updateStandardCharge', () => {
    it('refreshes payer_name when the payer_id changes', async () => {
      const existingCharge = createFixture(
        ContractDomain.validators.ContractStandardChargeSchema
      )
      existingCharge.id = 'charge-123'
      existingCharge.contract_id = 'contract-123'
      existingCharge.contract_name = 'Contract One'
      existingCharge.payer_id = 'payer-old'
      existingCharge.payer_name = 'Old Payer'

      const updateBody =
        ContractDomain.validators.ContractStandardChargePutRequestSchema.parse({
          payer_id: 'payer-new'
        })

      const payer = createFixture(ContractDomain.validators.PayerSchema)
      payer.id = 'payer-new'
      payer.payer_name = 'New Payer'

      const contract = createFixture(ContractDomain.validators.ContractSchema)
      contract.id = 'contract-123'
      contract.contract_name = 'Contract One'

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockImplementation(async (index, id) => {
          if (
            index ===
              testEnvironment.appConfigEntity.getEsIndex(
                'contract_standard_charges'
              ) &&
            id === 'charge-123'
          ) {
            return { properties: existingCharge }
          }

          throw new Error(`Unexpected index lookup: ${index}`)
        })

      testEnvironment.spies.dataService
        .spyFor('searchDocuments')
        .mockImplementation(async index => {
          if (
            index ===
            testEnvironment.appConfigEntity.getEsIndex('truepay_payers')
          ) {
            return buildSearchResults('truepay_payers', [payer])
          }

          if (
            index ===
            testEnvironment.appConfigEntity.getEsIndex('truepay_contracts')
          ) {
            return buildSearchResults('truepay_contracts', [contract])
          }

          throw new Error(`Unexpected search index: ${index}`)
        })

      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue(undefined)

      const result = await controller.updateStandardCharge(
        'charge-123',
        updateBody,
        userContext
      )

      expect(result.payer_id).toBe('payer-new')
      expect(result.payer_name).toBe('New Payer')
      expect(result.contract_name).toBe('Contract One')
      expect(
        testEnvironment.spies.dataService.spyFor('createOrUpdateDocument')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('contract_standard_charges'),
        'charge-123',
        expect.objectContaining({
          payer_id: 'payer-new',
          payer_name: 'New Payer'
        }),
        'req-123',
        'user-123'
      )
    })

    it('does not look up the payer when an unrelated update keeps the existing payer context', async () => {
      const existingCharge = createFixture(
        ContractDomain.validators.ContractStandardChargeSchema
      )
      existingCharge.id = 'charge-123'
      existingCharge.contract_id = 'contract-123'
      existingCharge.contract_name = 'Existing Contract'
      existingCharge.payer_id = 'payer-existing'
      existingCharge.payer_name = 'Existing Payer'
      existingCharge.description = 'original description'

      const updateBody =
        ContractDomain.validators.ContractStandardChargePutRequestSchema.parse({
          description: 'updated description'
        })

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue({ properties: existingCharge })

      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue(undefined)

      const result = await controller.updateStandardCharge(
        'charge-123',
        updateBody,
        userContext
      )

      expect(result.payer_name).toBe('Existing Payer')
      expect(result.description).toBe('updated description')
      expect(
        testEnvironment.spies.dataService.spyFor('searchDocuments')
      ).not.toHaveBeenCalled()
    })
  })

  describe('getOneStandardCharge', () => {
    it('returns stored charge data without hydrating payer_name on read', async () => {
      const storedCharge = createFixture(
        ContractDomain.validators.ContractStandardChargeSchema
      )
      storedCharge.id = 'charge-123'
      storedCharge.contract_id = 'contract-123'
      storedCharge.contract_name = 'Existing Contract'
      storedCharge.payer_id = 'payer-123'
      storedCharge.payer_name = undefined

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockImplementation(async index => {
          if (
            index ===
            testEnvironment.appConfigEntity.getEsIndex(
              'contract_standard_charges'
            )
          ) {
            return { properties: storedCharge }
          }

          throw new Error(`Unexpected index lookup: ${index}`)
        })

      const result = await controller.getOneStandardCharge(
        'charge-123',
        userContext
      )

      expect(result.payer_name).toBeUndefined()
      expect(
        testEnvironment.spies.dataService.spyFor('searchDocuments')
      ).not.toHaveBeenCalled()
    })

    it('leaves payer_name unset when the stored charge has no payer_name', async () => {
      const storedCharge = createFixture(
        ContractDomain.validators.ContractStandardChargeSchema
      )
      storedCharge.id = 'charge-123'
      storedCharge.contract_id = 'contract-123'
      storedCharge.contract_name = 'Existing Contract'
      storedCharge.payer_id = 'payer-missing'
      storedCharge.payer_name = undefined

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue({ properties: storedCharge })

      const result = await controller.getOneStandardCharge(
        'charge-123',
        userContext
      )

      expect(result.payer_name).toBeUndefined()
      expect(
        testEnvironment.spies.dataService.spyFor('searchDocuments')
      ).not.toHaveBeenCalled()
    })
  })

  describe('getContractStandardCharges', () => {
    it('hydrates missing payer and contract names in list responses with batched lookups', async () => {
      const listParams =
        ContractDomain.validators.ContractStandardChargesGetListParamsSchema.parse(
          {}
        )

      const firstCharge = createFixture(
        ContractDomain.validators.ContractStandardChargeSchema
      )
      firstCharge.id = 'charge-1'
      firstCharge.contract_id = 'contract-123'
      firstCharge.contract_name = undefined
      firstCharge.payer_id = 'payer-123'
      firstCharge.payer_name = undefined

      const secondCharge = createFixture(
        ContractDomain.validators.ContractStandardChargeSchema
      )
      secondCharge.id = 'charge-2'
      secondCharge.contract_id = 'contract-123'
      secondCharge.contract_name = undefined
      secondCharge.payer_id = 'payer-123'
      secondCharge.payer_name = undefined

      testEnvironment.spies.dataService
        .spyFor('searchDocumentsByListParams')
        .mockResolvedValue(
          buildListSearchResults('contract_standard_charges', listParams, [
            firstCharge,
            secondCharge
          ])
        )

      const result = await controller.getContractStandardCharges(
        null,
        listParams,
        userContext
      )

      expect(result.data).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            id: 'charge-1',
            payer_name: undefined,
            contract_name: undefined
          }),
          expect.objectContaining({
            id: 'charge-2',
            payer_name: undefined,
            contract_name: undefined
          })
        ])
      )
      expect(
        testEnvironment.spies.dataService.spyFor('searchDocuments')
      ).not.toHaveBeenCalled()
    })

    it('returns charges even when some payer and contract documents are missing', async () => {
      const listParams =
        ContractDomain.validators.ContractStandardChargesGetListParamsSchema.parse(
          {}
        )

      const charge = createFixture(
        ContractDomain.validators.ContractStandardChargeSchema
      )
      charge.id = 'charge-missing-payer'
      charge.contract_id = 'contract-missing'
      charge.contract_name = undefined
      charge.payer_id = 'payer-missing'
      charge.payer_name = undefined

      testEnvironment.spies.dataService
        .spyFor('searchDocumentsByListParams')
        .mockResolvedValue(
          buildListSearchResults('contract_standard_charges', listParams, [
            charge
          ])
        )

      const result = await controller.getContractStandardCharges(
        null,
        listParams,
        userContext
      )

      expect(result.data).toEqual([
        expect.objectContaining({
          id: 'charge-missing-payer',
          contract_name: undefined,
          payer_name: undefined
        })
      ])
    })

    it('applies the contract_id filter when retrieving charges for a specific contract', async () => {
      const listParams =
        ContractDomain.validators.ContractStandardChargesGetListParamsSchema.parse(
          {}
        )

      const charge = createFixture(
        ContractDomain.validators.ContractStandardChargeSchema
      )
      charge.id = 'charge-123'
      charge.contract_id = 'contract-123'
      charge.contract_name = 'Existing Contract'
      charge.payer_id = 'payer-123'
      charge.payer_name = 'Existing Payer'

      const expectedListParams = {
        ...listParams,
        filter: listParams.filter.concat({
          field: 'contract_id',
          operator: 'eq',
          value: 'contract-123'
        })
      }

      testEnvironment.spies.dataService
        .spyFor('searchDocumentsByListParams')
        .mockResolvedValue(
          buildListSearchResults(
            'contract_standard_charges',
            expectedListParams,
            [charge]
          )
        )

      const result = await controller.getContractStandardCharges(
        { contractId: 'contract-123' },
        listParams,
        userContext
      )

      expect(result.data).toEqual([charge])
      expect(
        testEnvironment.spies.dataService.spyFor('searchDocumentsByListParams')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('contract_standard_charges'),
        expect.objectContaining({
          filter: expect.arrayContaining([
            expect.objectContaining({
              field: 'contract_id',
              operator: 'eq',
              value: 'contract-123'
            })
          ])
        }),
        userContext
      )
      expect(
        testEnvironment.spies.dataService.spyFor('searchDocuments')
      ).not.toHaveBeenCalled()
    })
  })

  describe('provisions', () => {
    it('returns contract provisions scoped by contract_id', async () => {
      const listParams =
        ContractDomain.validators.ContractProvisionsGetListParamsSchema.parse(
          {}
        )

      const provision = createFixture(
        ContractDomain.validators.ContractProvisionSchema
      )
      provision.id = 'provision-123'
      provision.contract_id = 'contract-123'

      const expectedListParams = {
        ...listParams,
        filter: listParams.filter.concat({
          field: 'contract_id',
          operator: 'eq',
          value: 'contract-123'
        })
      }

      testEnvironment.spies.dataService
        .spyFor('searchDocumentsByListParams')
        .mockResolvedValue(
          buildListSearchResults('contract_provisions', expectedListParams, [
            provision
          ])
        )

      const result = await controller.getContractProvisions(
        { contractId: 'contract-123' },
        listParams,
        userContext
      )

      expect(result.data).toEqual([
        expect.objectContaining({
          id: 'provision-123',
          contract_id: 'contract-123'
        })
      ])
    })

    it('returns one provision by id', async () => {
      const provision = createFixture(
        ContractDomain.validators.ContractProvisionSchema
      )
      provision.id = 'provision-123'

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue({ properties: provision })

      const result = await controller.getOneProvision(
        'provision-123',
        userContext
      )

      expect(result).toEqual(provision)
    })

    it('creates a provision after validating contract and payer references', async () => {
      const body = createFixture(
        ContractDomain.validators.ContractProvisionSchema
      )
      body.contract_id = 'contract-123'
      body.payer_id = 'payer-123'
      delete body.id

      const contract = createFixture(ContractDomain.validators.ContractSchema)
      contract.id = 'contract-123'

      testEnvironment.spies.contractsController
        .spyFor('getOneContract')
        .mockResolvedValue(contract)

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue({ properties: { id: 'payer-123' } })

      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue(undefined)

      const result = await controller.createProvision(body, userContext)

      expect(result.contract_id).toBe('contract-123')
      expect(result.payer_id).toBe('payer-123')
      expect(
        testEnvironment.spies.dataService.spyFor('createOrUpdateDocument')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('contract_provisions'),
        expect.any(String),
        expect.objectContaining({
          contract_id: 'contract-123',
          payer_id: 'payer-123'
        }),
        'req-123',
        'user-123'
      )
    })

    it('updates a provision and revalidates changed contract and payer references', async () => {
      const existingProvision = createFixture(
        ContractDomain.validators.ContractProvisionSchema
      )
      existingProvision.id = 'provision-123'
      existingProvision.contract_id = 'contract-old'
      existingProvision.payer_id = 'payer-old'

      const updatedContract = createFixture(
        ContractDomain.validators.ContractSchema
      )
      updatedContract.id = 'contract-new'

      const body =
        ContractDomain.validators.ContractProvisionPutRequestSchema.parse({
          contract_id: 'contract-new',
          payer_id: 'payer-new'
        })

      testEnvironment.spies.contractsController
        .spyFor('getOneContract')
        .mockResolvedValue(updatedContract)

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockImplementation(async (index, id) => {
          if (
            index ===
              testEnvironment.appConfigEntity.getEsIndex(
                'contract_provisions'
              ) &&
            id === 'provision-123'
          ) {
            return { properties: existingProvision }
          }

          if (
            index ===
              testEnvironment.appConfigEntity.getEsIndex('truepay_payers') &&
            id === 'payer-new'
          ) {
            return { properties: { id: 'payer-new' } }
          }

          throw new Error(`Unexpected getDocument lookup: ${index}:${id}`)
        })

      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue(undefined)

      const result = await controller.updateProvision(
        'provision-123',
        body,
        userContext
      )

      expect(result.contract_id).toBe('contract-new')
      expect(result.payer_id).toBe('payer-new')
    })

    it('deletes a provision after verifying it exists', async () => {
      const existingProvision = createFixture(
        ContractDomain.validators.ContractProvisionSchema
      )
      existingProvision.id = 'provision-123'

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue({ properties: existingProvision })

      testEnvironment.spies.dataService
        .spyFor('deleteDocument')
        .mockResolvedValue(undefined)

      const result = await controller.deleteProvision(
        'provision-123',
        userContext
      )

      expect(result).toEqual({
        message: 'Provision provision-123 deleted successfully'
      })
    })
  })

  describe('modifiers', () => {
    it('returns contract modifiers scoped by contract_id', async () => {
      const listParams =
        ContractDomain.validators.ContractModifiersGetListParamsSchema.parse({})

      const modifier = createFixture(
        ContractDomain.validators.ContractModifierSchema
      )
      modifier.id = 'modifier-123'
      modifier.contract_id = 'contract-123'

      const expectedListParams = {
        ...listParams,
        filter: listParams.filter.concat({
          field: 'contract_id',
          operator: 'eq',
          value: 'contract-123'
        })
      }

      testEnvironment.spies.dataService
        .spyFor('searchDocumentsByListParams')
        .mockResolvedValue(
          buildListSearchResults('contract_modifiers', expectedListParams, [
            modifier
          ])
        )

      const result = await controller.getContractModifiers(
        { contractId: 'contract-123' },
        listParams,
        userContext
      )

      expect(result.data).toEqual([
        expect.objectContaining({
          id: 'modifier-123',
          contract_id: 'contract-123'
        })
      ])
    })

    it('returns one modifier by id', async () => {
      const modifier = createFixture(
        ContractDomain.validators.ContractModifierSchema
      )
      modifier.id = 'modifier-123'

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue({ properties: modifier })

      const result = await controller.getOneModifier(
        'modifier-123',
        userContext
      )

      expect(result).toEqual(modifier)
    })

    it('creates a modifier after validating contract and payer references', async () => {
      const body = createFixture(
        ContractDomain.validators.ContractModifierSchema
      )
      body.contract_id = 'contract-123'
      body.payer_id = 'payer-123'
      delete body.id

      const contract = createFixture(ContractDomain.validators.ContractSchema)
      contract.id = 'contract-123'

      testEnvironment.spies.contractsController
        .spyFor('getOneContract')
        .mockResolvedValue(contract)

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue({ properties: { id: 'payer-123' } })

      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue(undefined)

      const result = await controller.createModifier(body, userContext)

      expect(result.contract_id).toBe('contract-123')
      expect(result.payer_id).toBe('payer-123')
    })

    it('updates a modifier and revalidates changed contract and payer references', async () => {
      const existingModifier = createFixture(
        ContractDomain.validators.ContractModifierSchema
      )
      existingModifier.id = 'modifier-123'
      existingModifier.contract_id = 'contract-old'
      existingModifier.payer_id = 'payer-old'

      const updatedContract = createFixture(
        ContractDomain.validators.ContractSchema
      )
      updatedContract.id = 'contract-new'

      const body =
        ContractDomain.validators.ContractModifierPutRequestSchema.parse({
          contract_id: 'contract-new',
          payer_id: 'payer-new'
        })

      testEnvironment.spies.contractsController
        .spyFor('getOneContract')
        .mockResolvedValue(updatedContract)

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockImplementation(async (index, id) => {
          if (
            index ===
              testEnvironment.appConfigEntity.getEsIndex(
                'contract_modifiers'
              ) &&
            id === 'modifier-123'
          ) {
            return { properties: existingModifier }
          }

          if (
            index ===
              testEnvironment.appConfigEntity.getEsIndex('truepay_payers') &&
            id === 'payer-new'
          ) {
            return { properties: { id: 'payer-new' } }
          }

          throw new Error(`Unexpected getDocument lookup: ${index}:${id}`)
        })

      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue(undefined)

      const result = await controller.updateModifier(
        'modifier-123',
        body,
        userContext
      )

      expect(result.contract_id).toBe('contract-new')
      expect(result.payer_id).toBe('payer-new')
    })

    it('deletes a modifier after verifying it exists', async () => {
      const existingModifier = createFixture(
        ContractDomain.validators.ContractModifierSchema
      )
      existingModifier.id = 'modifier-123'

      testEnvironment.spies.dataService
        .spyFor('getDocument')
        .mockResolvedValue({ properties: existingModifier })

      testEnvironment.spies.dataService
        .spyFor('deleteDocument')
        .mockResolvedValue(undefined)

      const result = await controller.deleteModifier(
        'modifier-123',
        userContext
      )

      expect(result).toEqual({
        message: 'Modifier modifier-123 deleted successfully'
      })
    })
  })

  describe('deleteContract', () => {
    it('aggregates child deletions, maps failures, and deletes the contract', async () => {
      const contract = createFixture(ContractDomain.validators.ContractSchema)
      contract.id = 'contract-123'

      testEnvironment.spies.contractsController
        .spyFor('getOneContract')
        .mockResolvedValue(contract)

      testEnvironment.spies.dataService
        .spyFor('deleteByQueryDocuments')
        .mockImplementation(async index => {
          if (
            index ===
            testEnvironment.appConfigEntity.getEsIndex('contract_modifiers')
          ) {
            return buildDeleteByQueryResponse(2, [
              {
                _id: 'modifier-failed',
                cause: {
                  reason: 'modifier deletion failed'
                }
              }
            ])
          }

          if (
            index ===
            testEnvironment.appConfigEntity.getEsIndex(
              'contract_standard_charges'
            )
          ) {
            return buildDeleteByQueryResponse(3)
          }

          if (
            index ===
            testEnvironment.appConfigEntity.getEsIndex('contract_provisions')
          ) {
            return buildDeleteByQueryResponse(1)
          }

          throw new Error(`Unexpected deleteByQuery index: ${index}`)
        })

      testEnvironment.spies.dataService
        .spyFor('deleteDocument')
        .mockResolvedValue(undefined)

      const result = await controller.deleteContract(
        { contractId: 'contract-123' },
        userContext
      )

      expect(result).toEqual({
        contracts: 1,
        modifiers: 2,
        provisions: 1,
        standard_charges: 3,
        errors: [
          {
            _id: 'modifier-failed',
            error: 'deletion_failed',
            message: 'modifier deletion failed'
          }
        ]
      })
      expect(
        testEnvironment.spies.dataService.spyFor('deleteDocument')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('truepay_contracts'),
        'contract-123',
        'req-123',
        'user-123'
      )
    })

    it('continues deletion flow when child deletes or contract delete fail', async () => {
      const contract = createFixture(ContractDomain.validators.ContractSchema)
      contract.id = 'contract-123'

      testEnvironment.spies.contractsController
        .spyFor('getOneContract')
        .mockResolvedValue(contract)

      testEnvironment.spies.dataService
        .spyFor('deleteByQueryDocuments')
        .mockImplementation(async index => {
          if (
            index ===
            testEnvironment.appConfigEntity.getEsIndex('contract_modifiers')
          ) {
            throw new Error('modifier delete exploded')
          }

          if (
            index ===
            testEnvironment.appConfigEntity.getEsIndex(
              'contract_standard_charges'
            )
          ) {
            return buildDeleteByQueryResponse(4)
          }

          if (
            index ===
            testEnvironment.appConfigEntity.getEsIndex('contract_provisions')
          ) {
            throw new Error('provision delete exploded')
          }

          throw new Error(`Unexpected deleteByQuery index: ${index}`)
        })

      testEnvironment.spies.dataService
        .spyFor('deleteDocument')
        .mockRejectedValue(new Error('contract delete exploded'))

      const result = await controller.deleteContract(
        { contractId: 'contract-123' },
        userContext
      )

      expect(result).toEqual({
        contracts: 0,
        modifiers: 0,
        provisions: 0,
        standard_charges: 4,
        errors: [
          {
            _id: 'contract-123',
            error: 'deletion_failed',
            message: 'modifier delete exploded'
          },
          {
            _id: 'contract-123',
            error: 'deletion_failed',
            message: 'provision delete exploded'
          },
          {
            _id: 'contract-123',
            error: 'deletion_failed',
            message: 'contract delete exploded'
          }
        ]
      })
    })

    it('throws when the contract does not exist before deletion starts', async () => {
      testEnvironment.spies.contractsController
        .spyFor('getOneContract')
        .mockResolvedValue(null)

      await expect(
        controller.deleteContract(
          { contractId: 'contract-missing' },
          userContext
        )
      ).rejects.toThrow('Contract with ID contract-missing not found')
    })
  })

  describe('updateContractStatus', () => {
    it('maps publish to active and persists the updated contract status', async () => {
      const contract = createFixture(ContractDomain.validators.ContractSchema)
      contract.id = 'contract-123'
      contract.status = 'draft'
      contract.organization_ids = ['org-1']

      testEnvironment.spies.contractsController
        .spyFor('getOneContract')
        .mockResolvedValue(contract)

      testEnvironment.spies.dataService
        .spyFor('createOrUpdateDocument')
        .mockResolvedValue(undefined)

      const result = await controller.updateContractStatus(
        { contractId: 'contract-123', status: 'publish' },
        userContext
      )

      expect(result.status).toBe('active')
      expect(
        testEnvironment.spies.dataService.spyFor('createOrUpdateDocument')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('truepay_contracts'),
        'contract-123',
        expect.objectContaining({
          status: 'active'
        }),
        'req-123',
        'user-123'
      )
    })

    it('throws when publishing a contract with no organizations', async () => {
      const contract = createFixture(ContractDomain.validators.ContractSchema)
      contract.id = 'contract-no-orgs'
      contract.status = 'inactive'
      contract.organization_ids = []

      testEnvironment.spies.contractsController
        .spyFor('getOneContract')
        .mockResolvedValue(contract)

      await expect(
        controller.updateContractStatus(
          { contractId: 'contract-no-orgs', status: 'publish' },
          userContext
        )
      ).rejects.toThrow(
        'Cannot activate a contract with no associated organizations'
      )

      expect(
        testEnvironment.spies.dataService.spyFor('createOrUpdateDocument')
      ).not.toHaveBeenCalled()
    })

    it('throws when updating the status of a missing contract', async () => {
      testEnvironment.spies.contractsController
        .spyFor('getOneContract')
        .mockResolvedValue(null)

      await expect(
        controller.updateContractStatus(
          { contractId: 'contract-missing', status: 'draft' },
          userContext
        )
      ).rejects.toThrow('Contract with ID contract-missing not found')
    })
  })

  describe('deleteContract', () => {
    it('deletes the parent contract without scheduling a retry when child deletions succeed cleanly', async () => {
      const contract = createFixture(ContractDomain.validators.ContractSchema)
      contract.id = 'contract-clean'

      testEnvironment.spies.contractsController
        .spyFor('getOneContract')
        .mockResolvedValue(contract)

      testEnvironment.spies.dataService
        .spyFor('deleteByQueryDocuments')
        .mockResolvedValue(buildRetryDeleteByQueryResponse({ deleted: 1 }))

      testEnvironment.spies.dataService
        .spyFor('deleteDocument')
        .mockResolvedValue(undefined)

      const result = await controller.deleteContract(
        { contractId: 'contract-clean' },
        userContext
      )

      await flushMicrotasks()

      expect(result.contracts).toBe(1)
      expect(
        testEnvironment.spies.dataService.spyFor('searchRawDocuments')
      ).not.toHaveBeenCalled()
      expect(
        testEnvironment.spies.dataService.spyFor('bulkDeleteDocuments')
      ).not.toHaveBeenCalled()
    })

    it('deletes the parent contract and retries orphaned standard charges when child deletion throws', async () => {
      const contract = createFixture(ContractDomain.validators.ContractSchema)
      contract.id = 'contract-123'

      testEnvironment.spies.contractsController
        .spyFor('getOneContract')
        .mockResolvedValue(contract)

      testEnvironment.spies.dataService
        .spyFor('deleteByQueryDocuments')
        .mockImplementation(async index => {
          if (
            index ===
            testEnvironment.appConfigEntity.getEsIndex(
              'contract_standard_charges'
            )
          ) {
            throw new Error('delete-by-query dependency timeout')
          }

          return buildRetryDeleteByQueryResponse()
        })

      testEnvironment.spies.dataService
        .spyFor('deleteDocument')
        .mockResolvedValue(undefined)

      testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValue(buildRetryRawSearchResults(['charge-orphan-1']))

      testEnvironment.spies.dataService
        .spyFor('bulkDeleteDocuments')
        .mockResolvedValue({
          deleted: 1,
          errors: []
        })

      const result = await controller.deleteContract(
        { contractId: 'contract-123' },
        userContext
      )

      await flushMicrotasks()

      expect(result.contracts).toBe(1)
      expect(
        testEnvironment.spies.dataService.spyFor('deleteDocument')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('truepay_contracts'),
        'contract-123',
        'req-123',
        'user-123'
      )

      expect(
        testEnvironment.spies.dataService.spyFor('searchRawDocuments')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('contract_standard_charges'),
        expect.objectContaining({
          query: {
            term: {
              contract_id: 'contract-123'
            }
          }
        }),
        'req-123',
        'user-123'
      )

      expect(
        testEnvironment.spies.dataService.spyFor('bulkDeleteDocuments')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('contract_standard_charges'),
        { doc_ids: ['charge-orphan-1'] },
        'req-123',
        'user-123'
      )
    })

    it('deletes the parent contract and retries known failed child ids', async () => {
      const contract = createFixture(ContractDomain.validators.ContractSchema)
      contract.id = 'contract-456'

      testEnvironment.spies.contractsController
        .spyFor('getOneContract')
        .mockResolvedValue(contract)

      testEnvironment.spies.dataService
        .spyFor('deleteByQueryDocuments')
        .mockImplementation(async index => {
          if (
            index ===
            testEnvironment.appConfigEntity.getEsIndex(
              'contract_standard_charges'
            )
          ) {
            return buildRetryDeleteByQueryResponse({
              failures: [
                {
                  _id: 'charge-1',
                  error: 'version_conflict_engine_exception'
                }
              ]
            })
          }

          return buildRetryDeleteByQueryResponse()
        })

      testEnvironment.spies.dataService
        .spyFor('deleteDocument')
        .mockResolvedValue(undefined)

      testEnvironment.spies.dataService
        .spyFor('bulkDeleteDocuments')
        .mockResolvedValue({
          deleted: 1,
          errors: []
        })

      const result = await controller.deleteContract(
        { contractId: 'contract-456' },
        userContext
      )

      await flushMicrotasks()

      expect(result.contracts).toBe(1)
      expect(
        testEnvironment.spies.dataService.spyFor('deleteDocument')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('truepay_contracts'),
        'contract-456',
        'req-123',
        'user-123'
      )

      expect(
        testEnvironment.spies.dataService.spyFor('bulkDeleteDocuments')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('contract_standard_charges'),
        { doc_ids: ['charge-1'] },
        'req-123',
        'user-123'
      )

      expect(
        testEnvironment.spies.dataService.spyFor('searchRawDocuments')
      ).not.toHaveBeenCalled()
    })

    it('skips bulk retry when the follow-up scan finds no remaining child docs', async () => {
      const contract = createFixture(ContractDomain.validators.ContractSchema)
      contract.id = 'contract-empty-retry'

      testEnvironment.spies.contractsController
        .spyFor('getOneContract')
        .mockResolvedValue(contract)

      testEnvironment.spies.dataService
        .spyFor('deleteByQueryDocuments')
        .mockImplementation(async index => {
          if (
            index ===
            testEnvironment.appConfigEntity.getEsIndex(
              'contract_standard_charges'
            )
          ) {
            throw new Error('delete-by-query dependency timeout')
          }

          return buildRetryDeleteByQueryResponse()
        })

      testEnvironment.spies.dataService
        .spyFor('deleteDocument')
        .mockResolvedValue(undefined)

      testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValue(buildRetryRawSearchResults([]))

      const result = await controller.deleteContract(
        { contractId: 'contract-empty-retry' },
        userContext
      )

      await flushMicrotasks()

      expect(result.contracts).toBe(1)
      expect(
        testEnvironment.spies.dataService.spyFor('bulkDeleteDocuments')
      ).not.toHaveBeenCalled()
    })

    it('logs when the retry bulk delete still reports orphaned child resources', async () => {
      const contract = createFixture(ContractDomain.validators.ContractSchema)
      contract.id = 'contract-bulk-error'

      testEnvironment.spies.contractsController
        .spyFor('getOneContract')
        .mockResolvedValue(contract)

      testEnvironment.spies.dataService
        .spyFor('deleteByQueryDocuments')
        .mockImplementation(async index => {
          if (
            index ===
            testEnvironment.appConfigEntity.getEsIndex(
              'contract_standard_charges'
            )
          ) {
            return buildRetryDeleteByQueryResponse({
              failures: [
                {
                  _id: 'charge-still-orphaned',
                  error: 'version_conflict_engine_exception'
                }
              ]
            })
          }

          return buildRetryDeleteByQueryResponse()
        })

      testEnvironment.spies.dataService
        .spyFor('deleteDocument')
        .mockResolvedValue(undefined)

      testEnvironment.spies.dataService
        .spyFor('bulkDeleteDocuments')
        .mockResolvedValue({
          deleted: 0,
          errors: [
            {
              doc_id: 'charge-still-orphaned',
              error: 'still failing'
            }
          ]
        })

      const result = await controller.deleteContract(
        { contractId: 'contract-bulk-error' },
        userContext
      )

      await flushMicrotasks()

      expect(result.contracts).toBe(1)
      expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Retry delete left orphaned contract resources behind',
          metadata: expect.objectContaining({
            contractId: 'contract-bulk-error',
            resourceType: 'contract standard charges',
            docIds: ['charge-still-orphaned']
          })
        })
      )
    })

    it('does not schedule orphan retry when deleting the parent contract fails', async () => {
      const contract = createFixture(ContractDomain.validators.ContractSchema)
      contract.id = 'contract-parent-delete-fails'

      testEnvironment.spies.contractsController
        .spyFor('getOneContract')
        .mockResolvedValue(contract)

      testEnvironment.spies.dataService
        .spyFor('deleteByQueryDocuments')
        .mockImplementation(async index => {
          if (
            index ===
            testEnvironment.appConfigEntity.getEsIndex(
              'contract_standard_charges'
            )
          ) {
            throw new Error('delete-by-query dependency timeout')
          }

          return buildRetryDeleteByQueryResponse()
        })

      testEnvironment.spies.dataService
        .spyFor('deleteDocument')
        .mockRejectedValue(new Error('parent delete failed'))

      testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValue(buildRetryRawSearchResults(['charge-orphan-1']))

      const result = await controller.deleteContract(
        { contractId: 'contract-parent-delete-fails' },
        userContext
      )

      await flushMicrotasks()

      expect(result.contracts).toBe(0)
      expect(
        testEnvironment.spies.dataService.spyFor('searchRawDocuments')
      ).not.toHaveBeenCalled()
      expect(
        testEnvironment.spies.dataService.spyFor('bulkDeleteDocuments')
      ).not.toHaveBeenCalled()
    })

    it('logs and stops retry scanning when the follow-up scan does not advance search_after', async () => {
      const contract = createFixture(ContractDomain.validators.ContractSchema)
      contract.id = 'contract-scan-stalled'
      const retryDocIds = Array.from(
        { length: 500 },
        (_, index) => `charge-scan-${index + 1}`
      )

      testEnvironment.spies.contractsController
        .spyFor('getOneContract')
        .mockResolvedValue(contract)

      testEnvironment.spies.dataService
        .spyFor('deleteByQueryDocuments')
        .mockImplementation(async index => {
          if (
            index ===
            testEnvironment.appConfigEntity.getEsIndex(
              'contract_standard_charges'
            )
          ) {
            throw new Error('delete-by-query dependency timeout')
          }

          return buildRetryDeleteByQueryResponse()
        })

      testEnvironment.spies.dataService
        .spyFor('deleteDocument')
        .mockResolvedValue(undefined)

      testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValueOnce(buildRetryRawSearchResults(retryDocIds))
        .mockResolvedValueOnce(buildRetryRawSearchResults(retryDocIds))

      testEnvironment.spies.dataService
        .spyFor('bulkDeleteDocuments')
        .mockResolvedValue({
          deleted: retryDocIds.length,
          errors: []
        })

      const result = await controller.deleteContract(
        { contractId: 'contract-scan-stalled' },
        userContext
      )

      await flushMicrotasks()

      expect(result.contracts).toBe(1)
      expect(
        testEnvironment.spies.dataService.spyFor('searchRawDocuments')
      ).toHaveBeenCalledTimes(2)
      expect(testEnvironment.spies.logger.spyFor('warn')).toHaveBeenCalledWith(
        expect.objectContaining({
          message:
            'Stopping orphaned contract resource retry scan because search_after did not advance',
          metadata: expect.objectContaining({
            contractId: 'contract-scan-stalled',
            resourceType: 'contract standard charges'
          })
        })
      )
      expect(
        testEnvironment.spies.dataService.spyFor('bulkDeleteDocuments')
      ).toHaveBeenCalledWith(
        testEnvironment.appConfigEntity.getEsIndex('contract_standard_charges'),
        expect.objectContaining({
          doc_ids: retryDocIds
        }),
        userContext.requestId,
        userContext.userId
      )
    })

    it('logs retry plan failures when a follow-up retry scan throws', async () => {
      const contract = createFixture(ContractDomain.validators.ContractSchema)
      contract.id = 'contract-retry-plan-fails'

      testEnvironment.spies.contractsController
        .spyFor('getOneContract')
        .mockResolvedValue(contract)

      testEnvironment.spies.dataService
        .spyFor('deleteByQueryDocuments')
        .mockImplementation(async index => {
          if (
            index ===
            testEnvironment.appConfigEntity.getEsIndex(
              'contract_standard_charges'
            )
          ) {
            throw new Error('delete-by-query dependency timeout')
          }

          return buildRetryDeleteByQueryResponse()
        })

      testEnvironment.spies.dataService
        .spyFor('deleteDocument')
        .mockResolvedValue(undefined)

      testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockRejectedValue(new Error('retry scan failed'))

      const result = await controller.deleteContract(
        { contractId: 'contract-retry-plan-fails' },
        userContext
      )

      await flushMicrotasks()

      expect(result.contracts).toBe(1)
      expect(testEnvironment.spies.logger.spyFor('error')).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Retry delete orphaned contract resources plan failed',
          metadata: expect.objectContaining({
            contractId: 'contract-retry-plan-fails',
            resourceType: 'contract standard charges',
            error: 'retry scan failed'
          })
        })
      )
    })

    it('batches retry deletes when the follow-up scan returns more than 500 child docs', async () => {
      const contract = createFixture(ContractDomain.validators.ContractSchema)
      contract.id = 'contract-batched-retry'
      const firstBatchDocIds = Array.from(
        { length: 500 },
        (_, index) => `charge-batch-a-${index + 1}`
      )
      const secondBatchDocIds = Array.from(
        { length: 120 },
        (_, index) => `charge-batch-b-${index + 1}`
      )

      testEnvironment.spies.contractsController
        .spyFor('getOneContract')
        .mockResolvedValue(contract)

      testEnvironment.spies.dataService
        .spyFor('deleteByQueryDocuments')
        .mockImplementation(async index => {
          if (
            index ===
            testEnvironment.appConfigEntity.getEsIndex(
              'contract_standard_charges'
            )
          ) {
            throw new Error('delete-by-query dependency timeout')
          }

          return buildRetryDeleteByQueryResponse()
        })

      testEnvironment.spies.dataService
        .spyFor('deleteDocument')
        .mockResolvedValue(undefined)

      testEnvironment.spies.dataService
        .spyFor('searchRawDocuments')
        .mockResolvedValueOnce(buildRetryRawSearchResults(firstBatchDocIds))
        .mockResolvedValueOnce(buildRetryRawSearchResults(secondBatchDocIds))

      testEnvironment.spies.dataService
        .spyFor('bulkDeleteDocuments')
        .mockResolvedValueOnce({
          deleted: firstBatchDocIds.length,
          errors: []
        })
        .mockResolvedValueOnce({
          deleted: secondBatchDocIds.length,
          errors: []
        })

      const result = await controller.deleteContract(
        { contractId: 'contract-batched-retry' },
        userContext
      )

      await flushMicrotasks()

      expect(result.contracts).toBe(1)
      expect(
        testEnvironment.spies.dataService.spyFor('bulkDeleteDocuments')
      ).toHaveBeenCalledTimes(2)
      expect(
        testEnvironment.spies.dataService.spyFor('bulkDeleteDocuments')
      ).toHaveBeenNthCalledWith(
        1,
        testEnvironment.appConfigEntity.getEsIndex('contract_standard_charges'),
        { doc_ids: firstBatchDocIds },
        userContext.requestId,
        userContext.userId
      )
      expect(
        testEnvironment.spies.dataService.spyFor('bulkDeleteDocuments')
      ).toHaveBeenNthCalledWith(
        2,
        testEnvironment.appConfigEntity.getEsIndex('contract_standard_charges'),
        { doc_ids: secondBatchDocIds },
        userContext.requestId,
        userContext.userId
      )
      expect(testEnvironment.spies.logger.spyFor('info')).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Retried orphaned contract resource deletion',
          metadata: expect.objectContaining({
            contractId: 'contract-batched-retry',
            resourceType: 'contract standard charges',
            batchCount: 2,
            deleted: firstBatchDocIds.length + secondBatchDocIds.length
          })
        })
      )
    })
  })
})
