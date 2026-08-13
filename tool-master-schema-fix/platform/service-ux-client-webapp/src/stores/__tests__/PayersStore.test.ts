import { beforeEach, describe, expect, it } from 'vitest'
import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import { createTestContext } from '@/src/test/createTestContext'
import { DEFAULT_FILTER_OPTIONS_PAGE_SIZE } from '../GridStore'
import type { PayersStore } from '../PayersStore'

describe('PayersStore', () => {
  const testContext = createTestContext()
  let store: PayersStore

  function expectUrlSearchParams(value: unknown): URLSearchParams {
    expect(value).toBeInstanceOf(URLSearchParams)

    if (!(value instanceof URLSearchParams)) {
      throw new Error('Expected URLSearchParams')
    }

    return value
  }

  const mockPayers: ContractDomain.Payer[] = [
    {
      id: 'payer-1',
      payer_name: 'Aetna',
      external_payer_id: 'EXT-001'
    },
    {
      id: 'payer-2',
      payer_name: 'Blue Cross Blue Shield',
      external_payer_id: 'EXT-002'
    },
    {
      id: 'payer-3',
      payer_name: 'UnitedHealthcare',
      external_payer_id: 'EXT-003'
    }
  ]

  const mockPayersPage: ContractDomain.PayersGetResponse = {
    data: mockPayers,
    metadata: {
      pagination: {
        type: 'offset' as const,
        page: 1,
        size: 50,
        total: 3,
        totalPages: 1,
        hasMore: false
      },
      sort: [],
      filter: []
    }
  }

  const mockSinglePayerPage = (
    payer: ContractDomain.Payer
  ): ContractDomain.PayersGetResponse => ({
    data: [payer],
    metadata: {
      pagination: {
        type: 'offset' as const,
        page: 1,
        size: 1,
        total: 1,
        totalPages: 1,
        hasMore: false
      },
      sort: [],
      filter: []
    }
  })

  const mockEmptyPage: ContractDomain.PayersGetResponse = {
    data: [],
    metadata: {
      pagination: {
        type: 'offset' as const,
        page: 1,
        size: 1,
        total: 0,
        totalPages: 0,
        hasMore: false
      },
      sort: [],
      filter: []
    }
  }

  beforeEach(() => {
    testContext.restoreAll()
  })

  describe('init method', () => {
    it('should initialize without loading all payers (server-side model)', async () => {
      const environment = testContext.createEnvironment()
      const { payersStore } = testContext.createStores()
      store = payersStore

      const getPayersSpy =
        environment.spies.contractsRestService.spyFor('getPayers')

      await store.init()

      // Server-side grid does NOT bulk-load payers during init
      expect(getPayersSpy).not.toHaveBeenCalled()
    })
  })

  describe('fetchRows method', () => {
    it('should fetch a page of payers and populate the cache', async () => {
      const environment = testContext.createEnvironment()
      const { payersStore } = testContext.createStores()
      store = payersStore

      environment.spies.contractsRestService
        .spyFor('getPayers')
        .mockResolvedValue(mockPayersPage)

      const result = await store.fetchRows(0, 50)

      expect(result.rows).toHaveLength(3)
      expect(result.totalRows).toBe(3)

      // Cache should be populated
      expect(store.getPayerById('payer-1')).toBeDefined()
      expect(store.getPayerById('payer-2')).toBeDefined()
    })

    it('should accumulate payers in the cache across pages', async () => {
      const environment = testContext.createEnvironment()
      const { payersStore } = testContext.createStores()
      store = payersStore

      const page1: ContractDomain.PayersGetResponse = {
        // biome-ignore lint/style/noNonNullAssertion: test data is known to exist
        data: [mockPayers[0]!],
        metadata: {
          pagination: {
            type: 'offset' as const,
            page: 1,
            size: 1,
            total: 3,
            totalPages: 3,
            hasMore: true
          },
          sort: [],
          filter: []
        }
      }

      const page2: ContractDomain.PayersGetResponse = {
        // biome-ignore lint/style/noNonNullAssertion: test data is known to exist
        data: [mockPayers[1]!],
        metadata: {
          pagination: {
            type: 'offset' as const,
            page: 2,
            size: 1,
            total: 3,
            totalPages: 3,
            hasMore: false
          },
          sort: [],
          filter: []
        }
      }

      environment.spies.contractsRestService
        .spyFor('getPayers')
        .mockResolvedValueOnce(page1)
        .mockResolvedValueOnce(page2)

      await store.fetchRows(0, 1)
      await store.fetchRows(1, 1)

      // Both pages should be in cache
      expect(store.getPayerById('payer-1')).toBeDefined()
      expect(store.getPayerById('payer-2')).toBeDefined()
    })
  })

  describe('getPayerById method', () => {
    it('should return a cached payer synchronously', async () => {
      const environment = testContext.createEnvironment()
      const { payersStore } = testContext.createStores()
      store = payersStore

      environment.spies.contractsRestService
        .spyFor('getPayers')
        .mockResolvedValue(mockPayersPage)

      // Populate cache via fetchRows
      await store.fetchRows(0, 50)

      const payer = store.getPayerById('payer-2')
      expect(payer).toBeDefined()
      expect(payer?.name).toBe('Blue Cross Blue Shield')
    })

    it('should return undefined for unknown IDs before async fetch completes', () => {
      const environment = testContext.createEnvironment()
      const { payersStore } = testContext.createStores()
      store = payersStore

      // Stub so we don't get unhandled rejection noise
      environment.spies.contractsRestService
        .spyFor('getPayerById')
        .mockResolvedValue(undefined)
      environment.spies.contractsRestService
        .spyFor('getPayers')
        .mockResolvedValue(mockEmptyPage)

      const result = store.getPayerById('non-existent')
      expect(result).toBeUndefined()
    })

    it('should trigger a background fetch and populate cache for unknown IDs', async () => {
      const environment = testContext.createEnvironment()
      const { payersStore } = testContext.createStores()
      store = payersStore

      environment.spies.contractsRestService
        .spyFor('getPayerById')
        .mockResolvedValue(mockPayers[1])

      // First call — triggers background fetch, returns undefined
      const result1 = store.getPayerById('payer-2')
      expect(result1).toBeUndefined()

      // Join the in-flight fetch via deduplication — deterministic, no timers needed
      await store.fetchPayerById('payer-2')

      // Second call — now in cache
      const result2 = store.getPayerById('payer-2')
      expect(result2?.name).toBe('Blue Cross Blue Shield')
    })
  })

  describe('fetchPayerById method', () => {
    it('should return a payer from cache without API call', async () => {
      const environment = testContext.createEnvironment()
      const { payersStore } = testContext.createStores()
      store = payersStore

      const getPayersSpy = environment.spies.contractsRestService
        .spyFor('getPayers')
        .mockResolvedValue(mockPayersPage)

      // Populate cache first
      await store.fetchRows(0, 50)
      const callsAfterFetchRows = getPayersSpy.mock.calls.length

      // fetchPayerById should hit cache and NOT call API again
      const payer = await store.fetchPayerById('payer-1')
      expect(payer?.name).toBe('Aetna')
      expect(getPayersSpy).toHaveBeenCalledTimes(callsAfterFetchRows)
    })

    it('should call the API when payer is not in cache', async () => {
      const environment = testContext.createEnvironment()
      const { payersStore } = testContext.createStores()
      store = payersStore

      environment.spies.contractsRestService
        .spyFor('getPayerById')
        .mockResolvedValue(mockPayers[0])

      const payer = await store.fetchPayerById('payer-1')
      expect(payer?.name).toBe('Aetna')
    })

    it('should return undefined when payer is not found via API', async () => {
      const environment = testContext.createEnvironment()
      const { payersStore } = testContext.createStores()
      store = payersStore

      environment.spies.contractsRestService
        .spyFor('getPayerById')
        .mockResolvedValue(undefined)

      const payer = await store.fetchPayerById('non-existent')
      expect(payer).toBeUndefined()
    })

    it('should deduplicate concurrent requests for the same ID', async () => {
      const environment = testContext.createEnvironment()
      const { payersStore } = testContext.createStores()
      store = payersStore

      let resolve: (value: ContractDomain.Payer | undefined) => void
      const pending = new Promise<ContractDomain.Payer | undefined>(r => {
        resolve = r
      })

      const spy = environment.spies.contractsRestService
        .spyFor('getPayerById')
        .mockReturnValue(pending)

      const req1 = store.fetchPayerById('payer-1')
      const req2 = store.fetchPayerById('payer-1')

      // biome-ignore lint/style/noNonNullAssertion: resolve is set by Promise constructor
      resolve!(mockPayers[0])

      const [p1, p2] = await Promise.all([req1, req2])

      expect(spy).toHaveBeenCalledTimes(1)
      expect(p1?.name).toBe('Aetna')
      expect(p2?.name).toBe('Aetna')
    })
  })

  describe('fetchPayerFilterOptions static method', () => {
    it('should call the API directly with search term', async () => {
      const environment = testContext.createEnvironment()
      const { rootStore } = testContext.createStores()

      const getPayersSpy = environment.spies.contractsRestService
        .spyFor('getPayers')
        .mockResolvedValue(mockPayersPage)

      const { PayersStore } = await import('../PayersStore')
      const options = await PayersStore.fetchPayerFilterOptions(
        rootStore,
        'Aetna'
      )

      expect(options).toEqual({
        items: [
          { label: 'Aetna', value: 'payer-1' },
          { label: 'Blue Cross Blue Shield', value: 'payer-2' },
          { label: 'UnitedHealthcare', value: 'payer-3' }
        ],
        hasMore: false,
        totalCount: 3
      })

      const params = expectUrlSearchParams(getPayersSpy.mock.calls[0]?.[0])
      expect(params.get('filter[0]')).toBe('_any:contains:Aetna')
    })

    it('should return label/value pairs sorted alphabetically', async () => {
      const environment = testContext.createEnvironment()
      const { rootStore } = testContext.createStores()

      environment.spies.contractsRestService
        .spyFor('getPayers')
        .mockResolvedValue(mockPayersPage)

      const { PayersStore } = await import('../PayersStore')
      const options = await PayersStore.fetchPayerFilterOptions(rootStore, '')

      expect(options.items.length).toBeGreaterThan(0)
      expect(options.items[0]).toHaveProperty('label')
      expect(options.items[0]).toHaveProperty('value')
      expect(options.hasMore).toBe(false)

      // Should be sorted alphabetically
      for (let i = 1; i < options.items.length; i++) {
        expect(
          options.items[i - 1]?.label.localeCompare(options.items[i]?.label)
        ).toBeLessThanOrEqual(0)
      }
    })

    it('should forward the requested page as an offset query', async () => {
      const environment = testContext.createEnvironment()
      const { rootStore } = testContext.createStores()

      const pagedResponse: ContractDomain.PayersGetResponse = {
        data: [mockPayers[0]],
        metadata: {
          pagination: {
            type: 'offset',
            page: 3,
            size: 50,
            total: 120,
            totalPages: 3,
            hasMore: true
          },
          sort: [],
          filter: []
        }
      }

      const getPayersSpy = environment.spies.contractsRestService
        .spyFor('getPayers')
        .mockResolvedValue(pagedResponse)

      const { PayersStore } = await import('../PayersStore')
      const options = await PayersStore.fetchPayerFilterOptions(
        rootStore,
        '',
        2
      )

      const params = expectUrlSearchParams(getPayersSpy.mock.calls[0]?.[0])
      expect(params.get('page')).toBe('3')
      expect(params.get('size')).toBe(String(DEFAULT_FILTER_OPTIONS_PAGE_SIZE))
      expect(options).toEqual({
        items: [{ label: 'Aetna', value: 'payer-1' }],
        hasMore: true,
        totalCount: 120
      })
    })
  })

  describe('refreshPayers method', () => {
    it('should call refreshGrid', () => {
      const { payersStore } = testContext.createStores()
      store = payersStore

      // refreshGrid is synchronous and just clears the page cache
      expect(() => store.refreshPayers()).not.toThrow()
    })
  })

  describe('payers computed getter', () => {
    it('should return empty array initially', () => {
      const { payersStore } = testContext.createStores()
      store = payersStore

      expect(store.payers).toEqual([])
    })

    it('should reflect cache after fetchRows', async () => {
      const environment = testContext.createEnvironment()
      const { payersStore } = testContext.createStores()
      store = payersStore

      environment.spies.contractsRestService
        .spyFor('getPayers')
        .mockResolvedValue(mockPayersPage)

      await store.fetchRows(0, 50)

      expect(store.payers).toHaveLength(3)
    })
  })

  describe('getPayerByName method', () => {
    it('should find a payer by name from cache', async () => {
      const environment = testContext.createEnvironment()
      const { payersStore } = testContext.createStores()
      store = payersStore

      environment.spies.contractsRestService
        .spyFor('getPayers')
        .mockResolvedValue(mockPayersPage)

      await store.fetchRows(0, 50)

      const payer = store.getPayerByName('Aetna')
      expect(payer).toBeDefined()
      expect(payer?.id).toBe('payer-1')
    })

    it('should return undefined for unknown names', async () => {
      const environment = testContext.createEnvironment()
      const { payersStore } = testContext.createStores()
      store = payersStore

      environment.spies.contractsRestService
        .spyFor('getPayers')
        .mockResolvedValue(mockPayersPage)

      await store.fetchRows(0, 50)

      const payer = store.getPayerByName('Unknown Payer')
      expect(payer).toBeUndefined()
    })
  })

  describe('distinctParentPayers computed getter', () => {
    it('should return distinct parent payers from cached data', async () => {
      const environment = testContext.createEnvironment()
      const { payersStore } = testContext.createStores()
      store = payersStore

      environment.spies.contractsRestService
        .spyFor('getPayers')
        .mockResolvedValue(mockPayersPage)

      await store.fetchRows(0, 50)

      const distinctParents = store.distinctParentPayers
      expect(distinctParents).toBeDefined()
    })
  })
})
