// biome-ignore-all lint/complexity/useLiteralKeys: reason for disabling: 'Test file'
import { beforeEach, describe, expect, it } from 'vitest'
import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { createTestContext } from '@/src/test/createTestContext'
import type { OrganizationFilterStore } from '../OrganizationFilterStore'

describe('OrganizationFilterStore', () => {
  const testContext = createTestContext()
  let store: OrganizationFilterStore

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
        last_processed_at: '2024-01-01T00:00:00Z',
        frequency: 'daily',
        time: '02:00:00'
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
        last_processed_at: '2024-01-02T00:00:00Z',
        frequency: 'every 12 hours',
        time: '03:00:00'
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
        last_processed_at: null,
        frequency: 'daily',
        time: '04:00:00'
      }
    ]

  beforeEach(() => {
    testContext.restoreAll()
    const stores = testContext.createStores()
    store = stores.organizationFilterStore
  })

  describe('initialization', () => {
    it('should initialize with default values', () => {
      expect(store.ids).toBe(null)
      expect(store.hasOrganizations).toBe(false)
      expect(store.hasOrganizationLoadCompleted).toBe(false)
      expect(store.isOrganizationsDataLoading).toBe(false)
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

    it('should return false when no organizations are available', () => {
      store['_updateOrganizations']([])
      expect(store.hasOrganizations).toBe(false)
    })

    it('should return false when organizations is null', () => {
      store['_updateOrganizations'](undefined)
      expect(store.hasOrganizations).toBe(false)
    })
  })

  describe('hasOrganizationLoadCompleted computed property', () => {
    it('should return true when organizations have been loaded', () => {
      store['_updateOrganizations'](mockOrganizations)
      expect(store.hasOrganizationLoadCompleted).toBe(true)
    })

    it('should return true even when empty array is loaded', () => {
      store['_updateOrganizations']([])
      expect(store.hasOrganizationLoadCompleted).toBe(true)
    })

    it('should return false when organizations have not been loaded yet', () => {
      expect(store.hasOrganizationLoadCompleted).toBe(false)
    })
  })
})
