import { beforeEach, describe, expect, it } from 'vitest'
import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import { createTestContext } from '@/src/test/createTestContext'

function createContract(
  index: number,
  overrides?: Partial<ContractDomain.Contract>
): ContractDomain.Contract {
  return {
    id: `contract-${index}`,
    contract_name: `Contract ${index}`,
    organization_ids: [],
    effective_date_start: '2026-01-01T00:00:00.000Z',
    effective_date_end: '2026-01-31T00:00:00.000Z',
    payer_id: `payer-${index}`,
    payer_name: `Payer ${index}`,
    status: 'expired',
    ...overrides
  }
}

function createContracts(
  start: number,
  count: number
): ContractDomain.Contract[] {
  return Array.from({ length: count }, (_, offset) =>
    createContract(start + offset)
  )
}

/**
 * Builds an offset-pagination contracts response. When `filtering` is provided
 * it mirrors the backend's post-fetch validation metadata (raw items fetched vs
 * valid items returned).
 */
function createContractsResponse({
  data,
  total,
  page,
  hasMore,
  filtering
}: {
  data: ContractDomain.Contract[]
  total: number
  page: number
  hasMore: boolean
  filtering?: {
    totalItemsOnPage: number
    validItems: number
    filteredOut: number
  }
}): ContractDomain.ContractsGetResponse {
  return {
    data,
    metadata: {
      pagination: {
        type: 'offset',
        page,
        size: data.length,
        total,
        totalPages: Math.max(1, Math.ceil(total / 50)),
        hasMore,
        ...(filtering ? { filtering } : {})
      },
      sort: [],
      filter: []
    }
  }
}

describe('ContractsStore', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  describe('fetchRows', () => {
    it('returns a single page as-is when the backend does not filter', async () => {
      const environment = testContext.createEnvironment()
      const { contractsStore } = testContext.createStores()

      const getContractsSpy = environment.spies.contractsRestService
        .spyFor('getContracts')
        .mockResolvedValue(
          createContractsResponse({
            data: createContracts(1, 30),
            total: 30,
            page: 1,
            hasMore: false
          })
        )

      const result = await contractsStore.fetchRows(0, 50)

      expect(getContractsSpy).toHaveBeenCalledTimes(1)
      expect(result.rows).toHaveLength(30)
      expect(result.totalRows).toBe(30)
    })

    it('auto-advances to fill the requested block when a page is filtered short', async () => {
      // Replicates the dev scenario: page 1 fetched 50 raw rows but returned 46
      // after post-fetch validation (4 filtered out) with hasMore=true; page 2
      // returned the remaining 33 with hasMore=false. A naive single-page fetch
      // left grid rows 46-49 stuck on "Loading..." forever.
      const environment = testContext.createEnvironment()
      const { contractsStore } = testContext.createStores()

      const getContractsSpy =
        environment.spies.contractsRestService.spyFor('getContracts')
      getContractsSpy.mockResolvedValueOnce(
        createContractsResponse({
          data: createContracts(1, 46),
          total: 83,
          page: 1,
          hasMore: true,
          filtering: {
            totalItemsOnPage: 50,
            validItems: 46,
            filteredOut: 4
          }
        })
      )
      getContractsSpy.mockResolvedValueOnce(
        createContractsResponse({
          data: createContracts(47, 33),
          total: 83,
          page: 2,
          hasMore: false
        })
      )

      const result = await contractsStore.fetchRows(0, 50)

      // The helper advanced to the next page to fill the 50-row block instead of
      // committing a sparse 46-row block.
      expect(getContractsSpy).toHaveBeenCalledTimes(2)
      expect(result.rows).toHaveLength(50)
    })

    it('clamps total to the resolved boundary when raw pages are exhausted', async () => {
      // Last block: page returns fewer rows than requested and hasMore=false, so
      // the total must clamp to the real boundary rather than the inflated
      // pre-filter `total`, otherwise the trailing rows never resolve.
      const environment = testContext.createEnvironment()
      const { contractsStore } = testContext.createStores()

      environment.spies.contractsRestService
        .spyFor('getContracts')
        .mockResolvedValue(
          createContractsResponse({
            data: createContracts(47, 33),
            total: 83,
            page: 2,
            hasMore: false
          })
        )

      const result = await contractsStore.fetchRows(50, 50)

      expect(result.rows).toHaveLength(33)
      expect(result.totalRows).toBe(83)
    })

    it('hydrates the id cache with every contract fetched across pages', async () => {
      const environment = testContext.createEnvironment()
      const { contractsStore } = testContext.createStores()

      const getContractsSpy =
        environment.spies.contractsRestService.spyFor('getContracts')
      getContractsSpy.mockResolvedValueOnce(
        createContractsResponse({
          data: createContracts(1, 46),
          total: 83,
          page: 1,
          hasMore: true,
          filtering: {
            totalItemsOnPage: 50,
            validItems: 46,
            filteredOut: 4
          }
        })
      )
      getContractsSpy.mockResolvedValueOnce(
        createContractsResponse({
          data: createContracts(47, 33),
          total: 83,
          page: 2,
          hasMore: false
        })
      )

      await contractsStore.fetchRows(0, 50)

      // A contract that only appeared on the auto-advanced second page is cached.
      expect(contractsStore.getContractById('contract-79')).toBeDefined()
    })
  })
})
