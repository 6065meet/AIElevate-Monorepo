// biome-ignore-all lint/complexity/useLiteralKeys: reason for disabling: 'Test file'
import { beforeEach, describe, expect, it } from 'vitest'
import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { createTestContext } from '@/src/test/createTestContext'
import type { OrganizationsStore } from '../OrganizationsStore'

describe('OrganizationsStore', () => {
  const testContext = createTestContext()
  let store: OrganizationsStore

  const mockOrganizations: OrganizationDomain.OrganizationsSummaryGetResponse =
    [
      {
        id: 'org-1',
        name: 'Organization 1',
        description: 'Test org 1',
        ehr_vendor_id: 'vendor-1',
        connection_id: 'conn-1',
        administrators: ['admin1@test.com'],
        notes: false,
        status: 'healthy',
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z',
        connection: {
          id: 'conn-1',
          name: 'Connection 1',
          type: 'sql',
          frequency: 'daily',
          config: {
            type: 'sql',
            host: 'localhost',
            port: 8080,
            user: 'admin',
            database: 'db1'
          },
          error: null,
          last_processed_at: '2024-01-01T00:00:00Z',
          created_at: '2024-01-01T00:00:00Z',
          updated_at: '2024-01-01T00:00:00Z'
        }
      },
      {
        id: 'org-2',
        name: 'Organization 2',
        description: 'Test org 2',
        ehr_vendor_id: 'vendor-2',
        connection_id: 'conn-2',
        administrators: ['admin2@test.com'],
        notes: true,
        status: 'healthy',
        created_at: '2024-01-02T00:00:00Z',
        updated_at: '2024-01-02T00:00:00Z',
        connection: {
          id: 'conn-2',
          name: 'Connection 2',
          type: 'sql',
          frequency: 'every 12 hours',

          config: {
            type: 'sql',
            host: 'localhost',
            port: 8080,
            user: 'admin',
            database: 'db2'
          },
          error: null,
          last_processed_at: '2024-01-02T00:00:00Z',
          created_at: '2024-01-02T00:00:00Z',
          updated_at: '2024-01-02T00:00:00Z'
        }
      },
      {
        id: 'org-3',
        name: 'Organization 3',
        description: 'Test org 3',
        ehr_vendor_id: 'vendor-3',
        connection_id: 'conn-3',
        administrators: ['admin3@test.com'],
        notes: false,
        status: 'error',
        error_code: 'backend_error',
        created_at: '2024-01-03T00:00:00Z',
        updated_at: '2024-01-03T00:00:00Z',
        connection: {
          id: 'conn-3',
          name: 'Connection 3',
          type: 'sql',
          frequency: 'daily',

          config: {
            type: 'sql',
            host: 'localhost',
            port: 8080,
            user: 'admin',
            database: 'db3'
          },
          error: null,
          last_processed_at: null,
          created_at: '2024-01-03T00:00:00Z',
          updated_at: '2024-01-03T00:00:00Z'
        }
      }
    ]

  beforeEach(() => {
    testContext.restoreAll()
    const stores = testContext.createStores()
    store = stores.organizationsStore
  })

  describe('initialization', () => {
    it('should initialize with default values', () => {
      expect(store.ids).toBe(null)
      expect(store.hasOrganizations).toBe(false)
      expect(store.hasOrganizationLoadCompleted).toBe(false)
      expect(store.isLoading).toBe(false)
    })
  })

  describe('organization ID cleaning', () => {
    it('should clean invalid organization IDs when organizations are loaded', () => {
      // Set some IDs including invalid ones
      store.setIds(['org-1', 'invalid-org', 'org-2', 'another-invalid'])

      // Simulate loading organizations
      store['_updateOrganizations'](mockOrganizations)

      // Should only keep valid organization IDs
      expect(store.ids).toEqual(['org-1', 'org-2'])
    })

    it('should clean invalid organization IDs when setting new IDs', () => {
      // First load organizations
      store['_updateOrganizations'](mockOrganizations)

      // Then set IDs with some invalid ones
      store.setIds(['org-1', 'invalid-org', 'org-3'])

      // Should only keep valid organization IDs
      expect(store.ids).toEqual(['org-1', 'org-3'])
    })

    it('should handle empty organization list', () => {
      // Set some IDs
      store.setIds(['org-1', 'org-2'])

      // Load empty organization list
      store['_updateOrganizations']([])

      // Should clear all IDs
      expect(store.ids).toEqual(null)
    })

    it('should handle organizations without IDs', () => {
      const orgsWithoutIds = [
        {
          ...mockOrganizations[0],
          id: undefined
        },
        mockOrganizations[1]
      ] as OrganizationDomain.OrganizationsSummaryGetResponse

      // Set IDs that should be partially cleaned
      store.setIds(['org-1', 'org-2'])

      // Load organizations where one has no ID
      store['_updateOrganizations'](orgsWithoutIds)

      // Should only keep IDs for organizations that have valid IDs
      expect(store.ids).toEqual(['org-2'])
    })

    it('should not clean if no organizations data is available', () => {
      // Set IDs before organizations are loaded
      store.setIds(['org-1', 'invalid-org'])

      // Should not clean since no organization data is available yet
      expect(store.ids).toEqual(['org-1', 'invalid-org'])
    })

    it('should not clean if IDs are null', () => {
      // Load organizations
      store['_updateOrganizations'](mockOrganizations)

      // Set null IDs
      store.setIds(null)

      // Should remain null and not trigger cleaning
      expect(store.ids).toBe(null)
    })

    it('should not clean if all IDs are valid', () => {
      // Load organizations
      store['_updateOrganizations'](mockOrganizations)

      // Set all valid IDs
      store.setIds(['org-1', 'org-2', 'org-3'])

      // Should keep all IDs and not log cleaning
      expect(store.ids).toEqual(['org-1', 'org-2', 'org-3'])
    })

    it('should handle case where all IDs are invalid', () => {
      // Load organizations
      store['_updateOrganizations'](mockOrganizations)

      // Set all invalid IDs
      store.setIds(['invalid-1', 'invalid-2'])

      // Should clear all IDs
      expect(store.ids).toEqual([])
    })
  })

  describe('hasOrganizations computed property', () => {
    it('should return true when organizations are available', () => {
      store['_updateOrganizations'](mockOrganizations)
      expect(store.hasOrganizations).toBe(true)
    })

    it('should return false when no organizations have been loaded (empty array)', () => {
      store['_updateOrganizations']([])
      expect(store.hasOrganizations).toBe(false)
    })

    it('should return false when organizations data is absent (undefined input)', () => {
      store['_updateOrganizations'](undefined)
      expect(store.hasOrganizations).toBe(false)
    })
  })

  describe('hasOrganizationLoadCompleted computed property', () => {
    it('should return true when organizations have been loaded', () => {
      store['_updateOrganizations'](mockOrganizations)
      store['_setHasLoaded'](true)
      expect(store.hasOrganizationLoadCompleted).toBe(true)
    })

    it('should return true even when empty array is loaded', () => {
      store['_updateOrganizations']([])
      store['_setHasLoaded'](true)
      expect(store.hasOrganizationLoadCompleted).toBe(true)
    })

    it('should return false when organizations have not been loaded yet', () => {
      expect(store.hasOrganizationLoadCompleted).toBe(false)
    })
  })

  describe('init() idempotency', () => {
    it('should only initialize once when called multiple times simultaneously', async () => {
      const environment = testContext.createEnvironment()
      const { organizationsStore } = testContext.createStores()

      // Track how many times the API is called
      const getOrgListSpy = environment.spies.restService
        .spyFor('getOrganizationList')
        .mockResolvedValue(mockOrganizations)

      // Call init multiple times simultaneously
      const promises = [
        organizationsStore.init(),
        organizationsStore.init(),
        organizationsStore.init()
      ]

      await Promise.all(promises)

      // Should only fetch once despite multiple init calls
      expect(getOrgListSpy).toHaveBeenCalledTimes(1)
      expect(organizationsStore.hasOrganizationLoadCompleted).toBe(true)
      expect(organizationsStore.allOrganizations).toEqual(mockOrganizations)
    })

    it('should return immediately on subsequent calls after initialization completes', async () => {
      const environment = testContext.createEnvironment()
      const { organizationsStore } = testContext.createStores()

      const getOrgListSpy = environment.spies.restService
        .spyFor('getOrganizationList')
        .mockResolvedValue(mockOrganizations)

      // First init call
      await organizationsStore.init()
      expect(getOrgListSpy).toHaveBeenCalledTimes(1)

      // Subsequent init calls should return immediately without fetching
      await organizationsStore.init()
      await organizationsStore.init()

      // Should still only have been called once
      expect(getOrgListSpy).toHaveBeenCalledTimes(1)
      expect(organizationsStore.hasOrganizationLoadCompleted).toBe(true)
    })

    it('should clean up _initPromise after successful initialization', async () => {
      const environment = testContext.createEnvironment()
      const { organizationsStore } = testContext.createStores()

      environment.spies.restService
        .spyFor('getOrganizationList')
        .mockResolvedValue(mockOrganizations)

      // Verify _initPromise is null before init
      expect(organizationsStore['_initPromise']).toBe(null)

      // Call init and check that _initPromise is set during execution
      const initPromise = organizationsStore.init()
      expect(organizationsStore['_initPromise']).not.toBe(null)

      await initPromise

      // Verify _initPromise is cleaned up after completion
      expect(organizationsStore['_initPromise']).toBe(null)
    })

    it('should clean up _initPromise after failed initialization', async () => {
      const environment = testContext.createEnvironment()
      const { organizationsStore } = testContext.createStores()

      const error = new Error('Network error')
      environment.spies.restService
        .spyFor('getOrganizationList')
        .mockRejectedValue(error)

      // Verify _initPromise is null before init
      expect(organizationsStore['_initPromise']).toBe(null)

      // Call init and verify _initPromise is set during execution
      const initPromise = organizationsStore.init()
      expect(organizationsStore['_initPromise']).not.toBe(null)

      await initPromise

      // Verify _initPromise is cleaned up even after error
      expect(organizationsStore['_initPromise']).toBe(null)
      expect(organizationsStore.organizationsDataError).toEqual(error)
    })

    it('should re-initialize if previous initialization failed', async () => {
      const environment = testContext.createEnvironment()
      const { organizationsStore } = testContext.createStores()

      const getOrgListSpy = environment.spies.restService.spyFor(
        'getOrganizationList'
      )

      // First call fails
      getOrgListSpy.mockRejectedValueOnce(new Error('Network error'))
      await organizationsStore.init()

      expect(organizationsStore.organizationsDataError).not.toBe(null)
      expect(getOrgListSpy).toHaveBeenCalledTimes(1)

      // Second call succeeds
      getOrgListSpy.mockResolvedValueOnce(mockOrganizations)
      await organizationsStore.init()

      // Should have attempted to fetch again since first attempt failed
      expect(getOrgListSpy).toHaveBeenCalledTimes(2)
      expect(organizationsStore.hasOrganizationLoadCompleted).toBe(true)
      expect(organizationsStore.organizationsDataError).toBe(null)
    })

    it('should handle race condition where init is called during ongoing initialization', async () => {
      const environment = testContext.createEnvironment()
      const { organizationsStore } = testContext.createStores()

      let resolveFirstCall: (
        value: OrganizationDomain.OrganizationsSummaryGetResponse
      ) => void
      const firstCallPromise =
        new Promise<OrganizationDomain.OrganizationsSummaryGetResponse>(
          resolve => {
            resolveFirstCall = resolve
          }
        )

      const getOrgListSpy = environment.spies.restService
        .spyFor('getOrganizationList')
        .mockReturnValue(firstCallPromise)

      // Start first init call (won't resolve yet)
      const firstInit = organizationsStore.init()

      // Start second init call while first is still pending
      const secondInit = organizationsStore.init()

      // Resolve the API call
      // biome-ignore lint/style/noNonNullAssertion: resolveFirstCall is guaranteed to be assigned by the Promise constructor above
      resolveFirstCall!(mockOrganizations)

      await Promise.all([firstInit, secondInit]) // Should only have made one API call
      expect(getOrgListSpy).toHaveBeenCalledTimes(1)
      expect(organizationsStore.hasOrganizationLoadCompleted).toBe(true)
    })
  })

  describe('allOrganizations computed property', () => {
    it('should return organizations sorted alphabetically by name (case-insensitive)', () => {
      const unsorted: OrganizationDomain.OrganizationsSummaryGetResponse = [
        { ...mockOrganizations[0], id: 'org-z', name: 'Zebra Health' },
        { ...mockOrganizations[0], id: 'org-a', name: 'alpha clinic' },
        { ...mockOrganizations[0], id: 'org-m', name: 'Midtown Medical' }
      ]
      store['_updateOrganizations'](unsorted)
      expect(store.allOrganizations?.map(o => o.name)).toEqual([
        'alpha clinic',
        'Midtown Medical',
        'Zebra Health'
      ])
    })

    it('should sort numeric-prefixed names before alphabetic names', () => {
      // "10th Avenue Clinic" should sort before "alpha clinic" because
      // localeCompare with sensitivity:'base' places digits ahead of letters.
      const unsorted: OrganizationDomain.OrganizationsSummaryGetResponse = [
        { ...mockOrganizations[0], id: 'org-a', name: 'alpha clinic' },
        { ...mockOrganizations[0], id: 'org-m', name: 'Midtown Medical' },
        { ...mockOrganizations[0], id: 'org-10', name: '10th Avenue Clinic' }
      ]
      store['_updateOrganizations'](unsorted)
      expect(store.allOrganizations?.map(o => o.name)).toEqual([
        '10th Avenue Clinic',
        'alpha clinic',
        'Midtown Medical'
      ])
    })

    it('should return null when no organizations have been loaded', () => {
      expect(store.allOrganizations).toBeNull()
    })
  })

  describe('setSelectedIds', () => {
    it('should update ids when items are selected', () => {
      store['_updateOrganizations'](mockOrganizations)
      store.setSelectedIds([mockOrganizations[0], mockOrganizations[1]])
      expect(store.ids).toEqual(['org-1', 'org-2'])
    })

    it('should allow clearing when not loading', () => {
      store['_updateOrganizations'](mockOrganizations)
      store.setIds(['org-1'])
      store.setSelectedIds([])
      expect(store.ids).toEqual([])
    })

    it('should ignore spurious clears emitted during loading', () => {
      store['_updateOrganizations'](mockOrganizations)
      store.setIds(['org-1'])
      store['_setIsLoading'](true)
      store.setSelectedIds([])
      expect(store.ids).toEqual(['org-1'])
    })
  })
})
