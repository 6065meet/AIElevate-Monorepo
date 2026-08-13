import { beforeEach, describe, expect, it } from 'vitest'
import type { Breadcrumb, BreadcrumbInput } from '@/src/stores/BreadcrumbStore'
import { createTestContext } from '@/src/test/createTestContext'
import { ROUTES } from '../routes/config/routeConstants'

describe('BreadcrumbStore', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  describe('registerBreadcrumb', () => {
    it('should register a new breadcrumb and return href', () => {
      const { breadcrumbStore } = testContext.createStores()

      const breadcrumb: BreadcrumbInput = {
        label: 'Home',
        navigation: ROUTES.DASHBOARD
      }

      const href = breadcrumbStore.registerBreadcrumb(breadcrumb)

      expect(breadcrumbStore.breadcrumbs).toHaveLength(1)
      expect(breadcrumbStore.breadcrumbs[0].href).toBe(href)
      expect(breadcrumbStore.breadcrumbs[0].href).toBe(ROUTES.DASHBOARD)
      expect(breadcrumbStore.breadcrumbs[0].label).toBe('Home')
      expect(breadcrumbStore.breadcrumbs[0].navigation.to).toBe(
        ROUTES.DASHBOARD
      )
    })

    it('should overwrite breadcrumb when registering to same path', () => {
      const { breadcrumbStore } = testContext.createStores()

      const href1 = breadcrumbStore.registerBreadcrumb({
        label: 'Contract #123',
        navigation: ROUTES.TRUE_PAY
      })

      const href2 = breadcrumbStore.registerBreadcrumb({
        label: 'Contract - Updated Name',
        navigation: ROUTES.TRUE_PAY
      })

      // Same navigation means same href, so it overwrites
      expect(breadcrumbStore.breadcrumbs).toHaveLength(1)
      expect(href1).toBe(href2)
      expect(breadcrumbStore.breadcrumbs[0].label).toBe(
        'Contract - Updated Name'
      )
    })

    it('should register breadcrumbs with route params', () => {
      const { breadcrumbStore } = testContext.createStores()

      const href = breadcrumbStore.registerBreadcrumb({
        label: 'Contract Details',
        navigation: {
          to: ROUTES.TRUE_PAY_CONTRACT_DETAILS,
          params: { contractId: '123' }
        }
      })

      const breadcrumb = breadcrumbStore.breadcrumbs[0]
      expect(breadcrumb.href).toBe(href)
      expect(breadcrumb.href).toBe('/true-pay/contract-details/123')
      expect(breadcrumb.navigation.to).toBe(ROUTES.TRUE_PAY_CONTRACT_DETAILS)
      expect(breadcrumb.navigation.params).toEqual({ contractId: '123' })
    })

    it('should register multiple breadcrumbs', () => {
      const { breadcrumbStore } = testContext.createStores()

      breadcrumbStore.registerBreadcrumb({
        label: 'Home',
        navigation: ROUTES.DASHBOARD
      })

      breadcrumbStore.registerBreadcrumb({
        label: 'True Pay',
        navigation: ROUTES.TRUE_PAY
      })

      breadcrumbStore.registerBreadcrumb({
        label: 'Config',
        navigation: ROUTES.CONFIG
      })

      expect(breadcrumbStore.breadcrumbs).toHaveLength(3)
    })
  })

  describe('unregisterBreadcrumb', () => {
    it('should remove a breadcrumb by href', () => {
      const { breadcrumbStore } = testContext.createStores()

      const href1 = breadcrumbStore.registerBreadcrumb({
        label: 'Home',
        navigation: ROUTES.DASHBOARD
      })

      const href2 = breadcrumbStore.registerBreadcrumb({
        label: 'Config',
        navigation: ROUTES.CONFIG
      })

      expect(breadcrumbStore.breadcrumbs).toHaveLength(2)

      breadcrumbStore.unregisterBreadcrumb(href1)

      expect(breadcrumbStore.breadcrumbs).toHaveLength(1)
      expect(breadcrumbStore.breadcrumbs[0].href).toBe(href2)
      expect(breadcrumbStore.breadcrumbs[0].navigation.to).toBe(ROUTES.CONFIG)
    })

    it('should handle unregistering non-existent breadcrumb gracefully', () => {
      const { breadcrumbStore } = testContext.createStores()

      breadcrumbStore.registerBreadcrumb({
        label: 'Home',
        navigation: ROUTES.DASHBOARD
      })

      expect(() => {
        breadcrumbStore.unregisterBreadcrumb('/non-existent-href')
      }).not.toThrow()

      expect(breadcrumbStore.breadcrumbs).toHaveLength(1)
    })
  })

  describe('updateBreadcrumb', () => {
    it('should update breadcrumb label', () => {
      const { breadcrumbStore } = testContext.createStores()

      const href = breadcrumbStore.registerBreadcrumb({
        label: 'Loading...',
        navigation: ROUTES.TRUE_PAY
      })

      breadcrumbStore.updateBreadcrumb(href, {
        label: 'Contract - ABC Corp'
      })

      expect(breadcrumbStore.breadcrumbs[0].label).toBe('Contract - ABC Corp')
      expect(breadcrumbStore.breadcrumbs[0].navigation.to).toBe(ROUTES.TRUE_PAY)
    })

    it('should update multiple properties at once', () => {
      const { breadcrumbStore } = testContext.createStores()

      const href = breadcrumbStore.registerBreadcrumb({
        label: 'Page',
        navigation: ROUTES.DASHBOARD
      })

      breadcrumbStore.updateBreadcrumb(href, {
        label: 'Updated Page',
        order: 5
      })

      const breadcrumb = breadcrumbStore.breadcrumbs[0]
      expect(breadcrumb.label).toBe('Updated Page')
      expect(breadcrumb.navigation.to).toBe(ROUTES.DASHBOARD)
      expect(breadcrumb.order).toBe(5)
    })

    it('should do nothing when updating non-existent breadcrumb', () => {
      const { breadcrumbStore } = testContext.createStores()

      breadcrumbStore.registerBreadcrumb({
        label: 'Home',
        navigation: ROUTES.DASHBOARD
      })

      expect(() => {
        breadcrumbStore.updateBreadcrumb('/non-existent-href', {
          label: 'Updated'
        })
      }).not.toThrow()

      expect(breadcrumbStore.breadcrumbs).toHaveLength(1)
      expect(breadcrumbStore.breadcrumbs[0].label).toBe('Home')
    })
  })

  describe('breadcrumbs computed property', () => {
    it('should return breadcrumbs sorted by order', () => {
      const { breadcrumbStore } = testContext.createStores()

      // Register in non-sequential order
      breadcrumbStore.registerBreadcrumb({
        label: 'Contract',
        navigation: ROUTES.TRUE_PAY_CONTRACTS,
        order: 3
      })

      breadcrumbStore.registerBreadcrumb({
        label: 'Home',
        navigation: '/',
        order: 1
      })

      breadcrumbStore.registerBreadcrumb({
        label: 'Contracts',
        navigation: ROUTES.TRUE_PAY,
        order: 2
      })

      const breadcrumbs = breadcrumbStore.breadcrumbs

      expect(breadcrumbs[0].navigation.to).toBe('/')
      expect(breadcrumbs[1].navigation.to).toBe(ROUTES.TRUE_PAY)
      expect(breadcrumbs[2].navigation.to).toBe(ROUTES.TRUE_PAY_CONTRACTS)
    })

    it('should return empty array when no breadcrumbs registered', () => {
      const { breadcrumbStore } = testContext.createStores()

      expect(breadcrumbStore.breadcrumbs).toEqual([])
    })
  })

  describe('setOverride', () => {
    it('should return override breadcrumbs instead of registered ones', () => {
      const { breadcrumbStore } = testContext.createStores()

      // Register some breadcrumbs
      breadcrumbStore.registerBreadcrumb({
        label: 'Home',
        navigation: ROUTES.DASHBOARD,
        order: 1
      })

      breadcrumbStore.registerBreadcrumb({
        label: 'Contracts',
        navigation: '/true-pay',
        order: 2
      })

      // Set override
      const overrideBreadcrumbs: Breadcrumb[] = [
        {
          href: ROUTES.ACCOUNTS,
          label: 'Custom Page 1',
          navigation: { to: ROUTES.ACCOUNTS },
          order: 1
        },
        {
          href: ROUTES.ROLES,
          label: 'Custom Page 2',
          navigation: { to: ROUTES.ROLES },
          order: 2
        }
      ]

      breadcrumbStore.setOverride(overrideBreadcrumbs)

      expect(breadcrumbStore.breadcrumbs).toEqual(overrideBreadcrumbs)
      expect(breadcrumbStore.breadcrumbs).toHaveLength(2)
      expect(breadcrumbStore.breadcrumbs[0].navigation.to).toBe(ROUTES.ACCOUNTS)
    })

    it('should return registered breadcrumbs when override is cleared', () => {
      const { breadcrumbStore } = testContext.createStores()

      breadcrumbStore.registerBreadcrumb({
        label: 'Home',
        navigation: ROUTES.DASHBOARD,
        order: 1
      })

      const overrideBreadcrumbs: Breadcrumb[] = [
        {
          href: ROUTES.MICROSOFT,
          label: 'Custom',
          navigation: { to: ROUTES.MICROSOFT },
          order: 1
        }
      ]

      breadcrumbStore.setOverride(overrideBreadcrumbs)
      expect(breadcrumbStore.breadcrumbs[0].navigation.to).toBe(
        ROUTES.MICROSOFT
      )

      breadcrumbStore.setOverride(null)
      expect(breadcrumbStore.breadcrumbs[0].navigation.to).toBe(
        ROUTES.DASHBOARD
      )
    })

    it('should handle empty override array', () => {
      const { breadcrumbStore } = testContext.createStores()

      breadcrumbStore.registerBreadcrumb({
        label: 'Home',
        navigation: ROUTES.DASHBOARD,
        order: 1
      })

      breadcrumbStore.setOverride([])

      expect(breadcrumbStore.breadcrumbs).toEqual([])
      expect(breadcrumbStore.hasBreadcrumbs).toBe(false)
    })
  })

  describe('clearAll', () => {
    it('should clear all registered breadcrumbs', () => {
      const { breadcrumbStore } = testContext.createStores()

      breadcrumbStore.registerBreadcrumb({
        label: 'Home',
        navigation: ROUTES.DASHBOARD,
        order: 1
      })

      breadcrumbStore.registerBreadcrumb({
        label: 'Contracts',
        navigation: '/true-pay',
        order: 2
      })

      expect(breadcrumbStore.breadcrumbs).toHaveLength(2)

      breadcrumbStore.clearAll()

      expect(breadcrumbStore.breadcrumbs).toEqual([])
      expect(breadcrumbStore.hasBreadcrumbs).toBe(false)
    })

    it('should clear override when calling clearAll', () => {
      const { breadcrumbStore } = testContext.createStores()

      const overrideBreadcrumbs: Breadcrumb[] = [
        {
          href: ROUTES.DATASTORE_CONNECTION,
          label: 'Custom',
          navigation: { to: ROUTES.DATASTORE_CONNECTION },
          order: 1
        }
      ]

      breadcrumbStore.setOverride(overrideBreadcrumbs)
      expect(breadcrumbStore.breadcrumbs).toHaveLength(1)

      breadcrumbStore.clearAll()

      expect(breadcrumbStore.breadcrumbs).toEqual([])
    })

    it('should allow registering new breadcrumbs after clearAll', () => {
      const { breadcrumbStore } = testContext.createStores()

      breadcrumbStore.registerBreadcrumb({
        label: 'Home',
        navigation: ROUTES.DASHBOARD,
        order: 1
      })

      breadcrumbStore.clearAll()

      breadcrumbStore.registerBreadcrumb({
        label: 'New Breadcrumb',
        navigation: '/invite-users',
        order: 1
      })

      expect(breadcrumbStore.breadcrumbs).toHaveLength(1)
      expect(breadcrumbStore.breadcrumbs[0].navigation.to).toBe('/invite-users')
    })
  })

  describe('hasBreadcrumbs computed property', () => {
    it('should return true when breadcrumbs exist', () => {
      const { breadcrumbStore } = testContext.createStores()

      breadcrumbStore.registerBreadcrumb({
        label: 'Home',
        navigation: ROUTES.DASHBOARD,
        order: 1
      })

      expect(breadcrumbStore.hasBreadcrumbs).toBe(true)
    })

    it('should return false when no breadcrumbs exist', () => {
      const { breadcrumbStore } = testContext.createStores()

      expect(breadcrumbStore.hasBreadcrumbs).toBe(false)
    })

    it('should return false after clearing breadcrumbs', () => {
      const { breadcrumbStore } = testContext.createStores()

      breadcrumbStore.registerBreadcrumb({
        label: 'Home',
        navigation: ROUTES.DASHBOARD,
        order: 1
      })

      expect(breadcrumbStore.hasBreadcrumbs).toBe(true)

      breadcrumbStore.clearAll()

      expect(breadcrumbStore.hasBreadcrumbs).toBe(false)
    })

    it('should reflect override state', () => {
      const { breadcrumbStore } = testContext.createStores()

      breadcrumbStore.registerBreadcrumb({
        label: 'Home',
        navigation: ROUTES.DASHBOARD,
        order: 1
      })

      breadcrumbStore.setOverride([])

      expect(breadcrumbStore.hasBreadcrumbs).toBe(false)

      breadcrumbStore.setOverride([
        {
          href: ROUTES.MAGICLINK,
          label: 'Custom',
          navigation: { to: ROUTES.MAGICLINK },
          order: 1
        }
      ])

      expect(breadcrumbStore.hasBreadcrumbs).toBe(true)
    })
  })

  describe('edge cases', () => {
    it('should handle breadcrumbs with same order value', () => {
      const { breadcrumbStore } = testContext.createStores()

      breadcrumbStore.registerBreadcrumb({
        label: 'A',
        navigation: ROUTES.CONFIG,
        order: 1
      })

      breadcrumbStore.registerBreadcrumb({
        label: 'B',
        navigation: ROUTES.LOGIN,
        order: 1
      })

      breadcrumbStore.registerBreadcrumb({
        label: 'C',
        navigation: '/close',
        order: 1
      })

      // Should maintain insertion order when order values are equal
      expect(breadcrumbStore.breadcrumbs).toHaveLength(3)
    })

    it('should handle negative order values', () => {
      const { breadcrumbStore } = testContext.createStores()

      breadcrumbStore.registerBreadcrumb({
        label: 'Negative',
        navigation: ROUTES.ONBOARDING,
        order: -1
      })

      breadcrumbStore.registerBreadcrumb({
        label: 'Positive',
        navigation: ROUTES.EHR_CONNECTION,
        order: 1
      })

      breadcrumbStore.registerBreadcrumb({
        label: 'Zero',
        navigation: ROUTES.HEALTH_STATUS,
        order: 0
      })

      const breadcrumbs = breadcrumbStore.breadcrumbs
      expect(breadcrumbs[0].navigation.to).toBe(ROUTES.ONBOARDING)
      expect(breadcrumbs[1].navigation.to).toBe(ROUTES.HEALTH_STATUS)
      expect(breadcrumbs[2].navigation.to).toBe(ROUTES.EHR_CONNECTION)
    })
  })
})
