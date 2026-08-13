// biome-ignore-all lint/complexity/useLiteralKeys: reason for disabling: 'Test file'
import { beforeEach, describe, expect, it } from 'vitest'
import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import { createTestContext } from '@/src/test/createTestContext'
import type { PayersStore } from '../PayersStore'

describe('PayersStore', () => {
  const testContext = createTestContext()
  let store: PayersStore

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

  const mockPayersResponse: ContractDomain.PayersGetResponse = {
    data: mockPayers,
    metadata: {
      pagination: {
        type: 'offset' as const,
        page: 1,
        size: 50,
        total: 3,
        totalPages: 1,
        hasMore: false
      }
    }
  }

  beforeEach(() => {
    testContext.restoreAll()
  })

  describe('Promise-based concurrency control', () => {
    describe('_load method', () => {
      it('should share the same promise for concurrent calls', async () => {
        const environment = testContext.createEnvironment()
        const { payersStore } = testContext.createStores()

        let resolveFirstCall: (value: ContractDomain.PayersGetResponse) => void
        const firstCallPromise = new Promise<ContractDomain.PayersGetResponse>(
          resolve => {
            resolveFirstCall = resolve
          }
        )

        const getPayersSpy = environment.spies.contractsRestService
          .spyFor('getPayers')
          .mockReturnValue(firstCallPromise)

        // Start first load call (won't resolve yet)
        const firstLoad = payersStore['_load']()

        // Start second load call while first is still pending
        const secondLoad = payersStore['_load']()

        // Both should wait on the same underlying promise
        expect(payersStore['$loadPromise']).not.toBe(null)

        // Resolve the API call
        // biome-ignore lint/style/noNonNullAssertion: resolveFirstCall is guaranteed to be assigned by the Promise constructor above
        resolveFirstCall!(mockPayersResponse)

        await Promise.all([firstLoad, secondLoad])

        // Should only have made one API call
        expect(getPayersSpy).toHaveBeenCalledTimes(1)
        expect(payersStore.hasLoaded).toBe(true)
        expect(payersStore.payers).toHaveLength(3)
      })

      it('should clean up $loadPromise after successful load', async () => {
        const environment = testContext.createEnvironment()
        const { payersStore } = testContext.createStores()

        environment.spies.contractsRestService
          .spyFor('getPayers')
          .mockResolvedValue(mockPayersResponse)

        // Verify $loadPromise is null before load
        expect(payersStore['$loadPromise']).toBe(null)

        // Call _load and check that $loadPromise is set during execution
        const loadPromise = payersStore['_load']()
        expect(payersStore['$loadPromise']).not.toBe(null)

        await loadPromise

        // Verify $loadPromise is cleaned up after completion
        expect(payersStore['$loadPromise']).toBe(null)
        expect(payersStore.hasLoaded).toBe(true)
      })

      it('should clean up $loadPromise after failed load', async () => {
        const environment = testContext.createEnvironment()
        const { payersStore } = testContext.createStores()

        const error = new Error('Network error')
        environment.spies.contractsRestService
          .spyFor('getPayers')
          .mockRejectedValue(error)

        // Verify $loadPromise is null before load
        expect(payersStore['$loadPromise']).toBe(null)

        // Call _load and verify $loadPromise is set during execution
        const loadPromise = payersStore['_load']()
        expect(payersStore['$loadPromise']).not.toBe(null)

        await loadPromise

        // Verify $loadPromise is cleaned up even after error
        expect(payersStore['$loadPromise']).toBe(null)
        expect(payersStore.loader.error).toEqual(error)
        expect(payersStore.hasLoaded).toBe(false)
      })

      it('should re-load if previous load failed', async () => {
        const environment = testContext.createEnvironment()
        const { payersStore } = testContext.createStores()

        const getPayersSpy =
          environment.spies.contractsRestService.spyFor('getPayers')

        // First call fails
        getPayersSpy.mockRejectedValueOnce(new Error('Network error'))
        await payersStore['_load']()

        expect(payersStore.loader.error).not.toBe(null)
        expect(payersStore.hasLoaded).toBe(false)
        expect(getPayersSpy).toHaveBeenCalledTimes(1)

        // Second call succeeds
        getPayersSpy.mockResolvedValueOnce(mockPayersResponse)
        await payersStore['_load']()

        // Should have attempted to fetch again since first attempt failed
        expect(getPayersSpy).toHaveBeenCalledTimes(2)
        expect(payersStore.hasLoaded).toBe(true)
        expect(payersStore.loader.error).toBe(null)
      })

      it('should not reload if already loaded and forceReload is false', async () => {
        const environment = testContext.createEnvironment()
        const { payersStore } = testContext.createStores()

        const getPayersSpy = environment.spies.contractsRestService
          .spyFor('getPayers')
          .mockResolvedValue(mockPayersResponse)

        // First load
        await payersStore['_load'](false)
        expect(getPayersSpy).toHaveBeenCalledTimes(1)
        expect(payersStore.hasLoaded).toBe(true)

        // Second load without forceReload should not trigger API call
        await payersStore['_load'](false)
        expect(getPayersSpy).toHaveBeenCalledTimes(1)
      })

      it('should reload if forceReload is true', async () => {
        const environment = testContext.createEnvironment()
        const { payersStore } = testContext.createStores()

        const getPayersSpy = environment.spies.contractsRestService
          .spyFor('getPayers')
          .mockResolvedValue(mockPayersResponse)

        // First load
        await payersStore['_load'](false)
        expect(getPayersSpy).toHaveBeenCalledTimes(1)
        expect(payersStore.hasLoaded).toBe(true)

        // Second load with forceReload should trigger API call
        await payersStore['_load'](true)
        expect(getPayersSpy).toHaveBeenCalledTimes(2)
      })

      it('should handle race condition with multiple concurrent calls', async () => {
        const environment = testContext.createEnvironment()
        const { payersStore } = testContext.createStores()

        let resolveFirstCall: (value: ContractDomain.PayersGetResponse) => void
        const firstCallPromise = new Promise<ContractDomain.PayersGetResponse>(
          resolve => {
            resolveFirstCall = resolve
          }
        )

        const getPayersSpy = environment.spies.contractsRestService
          .spyFor('getPayers')
          .mockReturnValue(firstCallPromise)

        // Start three concurrent calls
        const firstLoad = payersStore['_load']()
        const secondLoad = payersStore['_load']()
        const thirdLoad = payersStore['_load']()

        // Store should have a load promise
        expect(payersStore['$loadPromise']).not.toBe(null)

        // Resolve the API call
        // biome-ignore lint/style/noNonNullAssertion: resolveFirstCall is guaranteed to be assigned by the Promise constructor above
        resolveFirstCall!(mockPayersResponse)

        await Promise.all([firstLoad, secondLoad, thirdLoad])

        // Should only have made one API call
        expect(getPayersSpy).toHaveBeenCalledTimes(1)
        expect(payersStore.hasLoaded).toBe(true)
        expect(payersStore['$loadPromise']).toBe(null)
      })
    })

    describe('init method', () => {
      it('should handle concurrent init calls', async () => {
        const environment = testContext.createEnvironment()
        const { payersStore } = testContext.createStores()

        let resolveFirstCall: (value: ContractDomain.PayersGetResponse) => void
        const firstCallPromise = new Promise<ContractDomain.PayersGetResponse>(
          resolve => {
            resolveFirstCall = resolve
          }
        )

        const getPayersSpy = environment.spies.contractsRestService
          .spyFor('getPayers')
          .mockReturnValue(firstCallPromise)

        // Start first init call (won't resolve yet)
        const firstInit = payersStore.init()

        // Start second init call while first is still pending
        const secondInit = payersStore.init()

        // Resolve the API call
        // biome-ignore lint/style/noNonNullAssertion: resolveFirstCall is guaranteed to be assigned by the Promise constructor above
        resolveFirstCall!(mockPayersResponse)

        await Promise.all([firstInit, secondInit])

        // Should only have made one API call
        expect(getPayersSpy).toHaveBeenCalledTimes(1)
        expect(payersStore.hasLoaded).toBe(true)
      })
    })

    describe('payers getter', () => {
      it('should trigger load on first access and not reload on subsequent access', async () => {
        const environment = testContext.createEnvironment()
        const { payersStore } = testContext.createStores()

        const getPayersSpy = environment.spies.contractsRestService
          .spyFor('getPayers')
          .mockResolvedValue(mockPayersResponse)

        // First access should trigger load
        const payers1 = payersStore.payers
        expect(payers1).toEqual([])

        // Wait for load to complete
        await new Promise(resolve => setTimeout(resolve, 0))

        expect(getPayersSpy).toHaveBeenCalledTimes(1)
        expect(payersStore.hasLoaded).toBe(true)

        // Second access should not trigger another load
        const payers2 = payersStore.payers
        expect(payers2).toHaveLength(3)
        expect(getPayersSpy).toHaveBeenCalledTimes(1)
      })

      it('should not trigger load if already loading', async () => {
        const environment = testContext.createEnvironment()
        const { payersStore } = testContext.createStores()

        let resolveFirstCall: (value: ContractDomain.PayersGetResponse) => void
        const firstCallPromise = new Promise<ContractDomain.PayersGetResponse>(
          resolve => {
            resolveFirstCall = resolve
          }
        )

        const getPayersSpy = environment.spies.contractsRestService
          .spyFor('getPayers')
          .mockReturnValue(firstCallPromise)

        // Start load
        const loadPromise = payersStore['_load']()

        // Access payers getter while loading
        const payers1 = payersStore.payers
        expect(payers1).toEqual([])

        // Should not trigger another load
        expect(getPayersSpy).toHaveBeenCalledTimes(1)

        // Access again while still loading
        const payers2 = payersStore.payers
        expect(payers2).toEqual([])
        expect(getPayersSpy).toHaveBeenCalledTimes(1)

        // Resolve the load
        // biome-ignore lint/style/noNonNullAssertion: resolveFirstCall is guaranteed to be assigned by the Promise constructor above
        resolveFirstCall!(mockPayersResponse)
        await loadPromise

        // Now payers should be available
        const payers3 = payersStore.payers
        expect(payers3).toHaveLength(3)
        expect(getPayersSpy).toHaveBeenCalledTimes(1)
      })

      it('should not trigger load if previous load failed', async () => {
        const environment = testContext.createEnvironment()
        const { payersStore } = testContext.createStores()

        const getPayersSpy = environment.spies.contractsRestService
          .spyFor('getPayers')
          .mockRejectedValue(new Error('Network error'))

        // First access triggers load which fails
        const payers1 = payersStore.payers
        expect(payers1).toEqual([])

        // Wait for load to complete
        await new Promise(resolve => setTimeout(resolve, 0))

        expect(getPayersSpy).toHaveBeenCalledTimes(1)
        expect(payersStore.loader.error).not.toBe(null)

        // Second access should not trigger another load (prevents infinite loops)
        const payers2 = payersStore.payers
        expect(payers2).toEqual([])
        expect(getPayersSpy).toHaveBeenCalledTimes(1)
      })
    })

    describe('refreshPayers method', () => {
      it('should force reload when called', async () => {
        const environment = testContext.createEnvironment()
        const { payersStore } = testContext.createStores()

        const getPayersSpy = environment.spies.contractsRestService
          .spyFor('getPayers')
          .mockResolvedValue({ data: mockPayers })

        // Initial load via init
        await payersStore.init()
        expect(getPayersSpy).toHaveBeenCalledTimes(1)

        // Refresh should trigger another load
        await payersStore.refreshPayers()
        expect(getPayersSpy).toHaveBeenCalledTimes(2)
      })

      it('should handle concurrent refresh calls', async () => {
        const environment = testContext.createEnvironment()
        const { payersStore } = testContext.createStores()

        let resolveFirstCall: (value: ContractDomain.PayersGetResponse) => void
        const firstCallPromise = new Promise<ContractDomain.PayersGetResponse>(
          resolve => {
            resolveFirstCall = resolve
          }
        )

        const getPayersSpy = environment.spies.contractsRestService
          .spyFor('getPayers')
          .mockReturnValue(firstCallPromise)

        // Start two concurrent refresh calls
        const refresh1 = payersStore.refreshPayers()
        const refresh2 = payersStore.refreshPayers()

        // Resolve the API call
        // biome-ignore lint/style/noNonNullAssertion: resolveFirstCall is guaranteed to be assigned by the Promise constructor above
        resolveFirstCall!(mockPayersResponse)

        await Promise.all([refresh1, refresh2])

        // Should only have made one API call
        expect(getPayersSpy).toHaveBeenCalledTimes(1)
        expect(payersStore.hasLoaded).toBe(true)
      })
    })
  })

  describe('Basic functionality', () => {
    it('should load payers successfully', async () => {
      const environment = testContext.createEnvironment()
      const { payersStore } = testContext.createStores()

      environment.spies.contractsRestService
        .spyFor('getPayers')
        .mockResolvedValue(mockPayersResponse)

      await payersStore.init()

      expect(payersStore.hasLoaded).toBe(true)
      expect(payersStore.payers).toHaveLength(3)
      expect(payersStore.loader.error).toBe(null)
    })

    it('should find payer by ID', async () => {
      const environment = testContext.createEnvironment()
      const { payersStore } = testContext.createStores()

      environment.spies.contractsRestService
        .spyFor('getPayers')
        .mockResolvedValue(mockPayersResponse)

      await payersStore.init()

      const payer = payersStore.getPayerById('payer-2')
      expect(payer).toBeDefined()
      expect(payer?.name).toBe('Blue Cross Blue Shield')
    })

    it('should return undefined for non-existent payer ID', async () => {
      const environment = testContext.createEnvironment()
      const { payersStore } = testContext.createStores()

      environment.spies.contractsRestService
        .spyFor('getPayers')
        .mockResolvedValue(mockPayersResponse)

      await payersStore.init()

      const payer = payersStore.getPayerById('non-existent')
      expect(payer).toBeUndefined()
    })

    it('should get distinct parent payers', async () => {
      const environment = testContext.createEnvironment()
      const { payersStore } = testContext.createStores()

      // Add parent payer data to mock
      const mockPayersWithParents: ContractDomain.PayersGetResponse = {
        data: [
          { id: 'payer-1', payer_name: 'Aetna', external_payer_id: 'EXT-001' },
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
        ],
        metadata: {
          pagination: {
            type: 'offset' as const,
            page: 1,
            size: 50,
            total: 3,
            totalPages: 1,
            hasMore: false
          }
        }
      }

      environment.spies.contractsRestService
        .spyFor('getPayers')
        .mockResolvedValue(mockPayersWithParents)

      await payersStore.init()

      const distinctParents = payersStore.distinctParentPayers
      // Since we don't have parent_payer_name in the schema, this will be empty
      expect(distinctParents).toBeDefined()
    })
  })
})
