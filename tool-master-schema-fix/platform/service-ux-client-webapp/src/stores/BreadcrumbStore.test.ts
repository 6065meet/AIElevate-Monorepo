import { createElement, isValidElement } from 'react'
import { beforeEach, describe, expect, it } from 'vitest'
import type { Breadcrumb, BreadcrumbInput } from '@/src/stores/BreadcrumbStore'
import { createTestContext } from '@/src/test/createTestContext'

function hasNavigation(breadcrumb: Breadcrumb): breadcrumb is Breadcrumb & {
  navigation: NonNullable<Breadcrumb['navigation']>
} {
  return breadcrumb.navigation !== undefined
}

function expectNavigation(breadcrumb: Breadcrumb) {
  expect(hasNavigation(breadcrumb)).toBe(true)

  if (!hasNavigation(breadcrumb)) {
    throw new Error('Expected breadcrumb navigation to be defined')
  }

  return breadcrumb.navigation
}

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
        navigation: '/dashboard'
      }

      const href = breadcrumbStore.registerBreadcrumb(breadcrumb)

      expect(breadcrumbStore.breadcrumbs).toHaveLength(1)
      expect(breadcrumbStore.breadcrumbs[0].href).toBe(href)
      expect(breadcrumbStore.breadcrumbs[0].href).toBe('/dashboard')
      expect(breadcrumbStore.breadcrumbs[0].label).toBe('Home')
      expect(expectNavigation(breadcrumbStore.breadcrumbs[0]).to).toBe(
        '/dashboard'
      )
    })

    it('should overwrite breadcrumb when registering to same path', () => {
      const { breadcrumbStore } = testContext.createStores()

      const href1 = breadcrumbStore.registerBreadcrumb({
        label: 'Contract #123',
        navigation: '/true-pay'
      })

      const href2 = breadcrumbStore.registerBreadcrumb({
        label: 'Contract - Updated Name',
        navigation: '/true-pay'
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
          to: '/true-pay/contract-details/$contractId',
          params: { contractId: '123' }
        }
      })

      const breadcrumb = breadcrumbStore.breadcrumbs[0]
      expect(breadcrumb.href).toBe(href)
      expect(breadcrumb.href).toBe('/true-pay/contract-details/123')
      expect(expectNavigation(breadcrumb).to).toBe(
        '/true-pay/contract-details/$contractId'
      )
      expect(expectNavigation(breadcrumb).params).toEqual({ contractId: '123' })
    })

    it('should register multiple breadcrumbs', () => {
      const { breadcrumbStore } = testContext.createStores()

      breadcrumbStore.registerBreadcrumb({
        label: 'Home',
        navigation: '/dashboard'
      })

      breadcrumbStore.registerBreadcrumb({
        label: 'True Pay',
        navigation: '/true-pay'
      })

      breadcrumbStore.registerBreadcrumb({
        label: 'Config',
        navigation: '/config'
      })

      expect(breadcrumbStore.breadcrumbs).toHaveLength(3)
    })

    it('should register breadcrumb labels provided as react nodes', () => {
      const { breadcrumbStore } = testContext.createStores()
      const label = createElement('span', null, 'Loading')

      breadcrumbStore.registerBreadcrumb({
        label,
        navigation: '/dashboard'
      })

      const storedLabel = breadcrumbStore.breadcrumbs[0].label

      expect(isValidElement<{ children?: string }>(storedLabel)).toBe(true)

      if (!isValidElement<{ children?: string }>(storedLabel)) {
        throw new Error('Expected breadcrumb label to be a React element')
      }

      expect(storedLabel.props.children).toBe('Loading')
    })

    it('should register breadcrumbs without navigation', () => {
      const { breadcrumbStore } = testContext.createStores()

      const href = breadcrumbStore.registerBreadcrumb({
        label: 'Encounter loading'
      })

      expect(breadcrumbStore.breadcrumbs).toHaveLength(1)
      expect(breadcrumbStore.breadcrumbs[0].href).toBe(href)
      expect(breadcrumbStore.breadcrumbs[0].href).toMatch(/^__breadcrumb-/)
      expect(breadcrumbStore.breadcrumbs[0].label).toBe('Encounter loading')
      expect(breadcrumbStore.breadcrumbs[0].navigation).toBeUndefined()
    })
  })

  describe('unregisterBreadcrumb', () => {
    it('should remove a breadcrumb by href', () => {
      const { breadcrumbStore } = testContext.createStores()

      const href1 = breadcrumbStore.registerBreadcrumb({
        label: 'Home',
        navigation: '/dashboard'
      })

      const href2 = breadcrumbStore.registerBreadcrumb({
        label: 'Config',
        navigation: '/config'
      })

      expect(breadcrumbStore.breadcrumbs).toHaveLength(2)

      breadcrumbStore.unregisterBreadcrumb(href1)

      expect(breadcrumbStore.breadcrumbs).toHaveLength(1)
      expect(breadcrumbStore.breadcrumbs[0].href).toBe(href2)
      expect(expectNavigation(breadcrumbStore.breadcrumbs[0]).to).toBe(
        '/config'
      )
    })

    it('should handle unregistering non-existent breadcrumb gracefully', () => {
      const { breadcrumbStore } = testContext.createStores()

      breadcrumbStore.registerBreadcrumb({
        label: 'Home',
        navigation: '/dashboard'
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
        navigation: '/true-pay'
      })

      breadcrumbStore.updateBreadcrumb(href, {
        label: 'Contract - ABC Corp'
      })

      expect(breadcrumbStore.breadcrumbs[0].label).toBe('Contract - ABC Corp')
      expect(expectNavigation(breadcrumbStore.breadcrumbs[0]).to).toBe(
        '/true-pay'
      )
    })

    it('should update multiple properties at once', () => {
      const { breadcrumbStore } = testContext.createStores()

      const href = breadcrumbStore.registerBreadcrumb({
        label: 'Page',
        navigation: '/dashboard'
      })

      breadcrumbStore.updateBreadcrumb(href, {
        label: 'Updated Page',
        order: 5
      })

      const breadcrumb = breadcrumbStore.breadcrumbs[0]
      expect(breadcrumb.label).toBe('Updated Page')
      expect(expectNavigation(breadcrumb).to).toBe('/dashboard')
      expect(breadcrumb.order).toBe(5)
    })

    it('should do nothing when updating non-existent breadcrumb', () => {
      const { breadcrumbStore } = testContext.createStores()

      breadcrumbStore.registerBreadcrumb({
        label: 'Home',
        navigation: '/dashboard'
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
        navigation: '/true-pay/contracts',
        order: 3
      })

      breadcrumbStore.registerBreadcrumb({
        label: 'Home',
        navigation: '/',
        order: 1
      })

      breadcrumbStore.registerBreadcrumb({
        label: 'Contracts',
        navigation: '/true-pay',
        order: 2
      })

      const breadcrumbs = breadcrumbStore.breadcrumbs
      expect(expectNavigation(breadcrumbs[0]).to).toBe('/')
      expect(expectNavigation(breadcrumbs[1]).to).toBe('/true-pay')
      expect(expectNavigation(breadcrumbs[2]).to).toBe('/true-pay/contracts')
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
        navigation: '/dashboard',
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
          href: '/config/accounts',
          label: 'Custom Page 1',
          navigation: { to: '/config/accounts' },
          order: 1
        },
        {
          href: '/config/roles',
          label: 'Custom Page 2',
          navigation: { to: '/config/roles' },
          order: 2
        }
      ]

      breadcrumbStore.setOverride(overrideBreadcrumbs)

      expect(breadcrumbStore.breadcrumbs).toEqual(overrideBreadcrumbs)
      expect(breadcrumbStore.breadcrumbs).toHaveLength(2)
      expect(expectNavigation(breadcrumbStore.breadcrumbs[0]).to).toBe(
        '/config/accounts'
      )
    })

    it('should return registered breadcrumbs when override is cleared', () => {
      const { breadcrumbStore } = testContext.createStores()

      breadcrumbStore.registerBreadcrumb({
        label: 'Home',
        navigation: '/dashboard',
        order: 1
      })

      const overrideBreadcrumbs: Breadcrumb[] = [
        {
          href: '/config/microsoft',
          label: 'Custom',
          navigation: { to: '/config/microsoft' },
          order: 1
        }
      ]

      breadcrumbStore.setOverride(overrideBreadcrumbs)
      expect(expectNavigation(breadcrumbStore.breadcrumbs[0]).to).toBe(
        '/config/microsoft'
      )

      breadcrumbStore.setOverride(null)
      expect(expectNavigation(breadcrumbStore.breadcrumbs[0]).to).toBe(
        '/dashboard'
      )
    })

    it('should handle empty override array', () => {
      const { breadcrumbStore } = testContext.createStores()

      breadcrumbStore.registerBreadcrumb({
        label: 'Home',
        navigation: '/dashboard',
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
        navigation: '/dashboard',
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
          href: '/config/security-settings',
          label: 'Custom',
          navigation: { to: '/config/security-settings' },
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
        navigation: '/dashboard',
        order: 1
      })

      breadcrumbStore.clearAll()

      breadcrumbStore.registerBreadcrumb({
        label: 'New Breadcrumb',
        navigation: '/invite-users',
        order: 1
      })

      expect(breadcrumbStore.breadcrumbs).toHaveLength(1)
      expect(expectNavigation(breadcrumbStore.breadcrumbs[0]).to).toBe(
        '/invite-users'
      )
    })
  })

  describe('hasBreadcrumbs computed property', () => {
    it('should return true when breadcrumbs exist', () => {
      const { breadcrumbStore } = testContext.createStores()

      breadcrumbStore.registerBreadcrumb({
        label: 'Home',
        navigation: '/dashboard',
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
        navigation: '/dashboard',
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
        navigation: '/dashboard',
        order: 1
      })

      breadcrumbStore.setOverride([])

      expect(breadcrumbStore.hasBreadcrumbs).toBe(false)

      breadcrumbStore.setOverride([
        {
          href: '/config/magiclink',
          label: 'Custom',
          navigation: { to: '/config/magiclink' },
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
        navigation: '/config',
        order: 1
      })

      breadcrumbStore.registerBreadcrumb({
        label: 'B',
        navigation: '/login',
        order: 1
      })

      breadcrumbStore.registerBreadcrumb({
        label: 'C',
        navigation: '/config/security-settings',
        order: 1
      })

      // Should maintain insertion order when order values are equal
      expect(breadcrumbStore.breadcrumbs).toHaveLength(3)
    })

    it('should handle negative order values', () => {
      const { breadcrumbStore } = testContext.createStores()

      breadcrumbStore.registerBreadcrumb({
        label: 'Negative',
        navigation: '/login',
        order: -1
      })

      breadcrumbStore.registerBreadcrumb({
        label: 'Positive',
        navigation: '/ehr-connection',
        order: 1
      })

      const breadcrumbs = breadcrumbStore.breadcrumbs

      expect(expectNavigation(breadcrumbs[0]).to).toBe('/login')
      expect(expectNavigation(breadcrumbs[1]).to).toBe('/ehr-connection')
    })
  })
})
