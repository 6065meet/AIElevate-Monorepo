import { beforeEach, describe, expect, it } from 'vitest'
import { createTestContext } from '@/src/test/createTestContext'
import { DrawerStore } from '../DrawerStore'
import type { RootStore } from '../RootStore'

describe('DrawerStore', () => {
  const testContext = createTestContext()
  let rootStore: RootStore
  let drawerStore: DrawerStore
  let paneStore: DrawerStore

  beforeEach(() => {
    testContext.restoreAll()
    rootStore = testContext.createStores().rootStore

    drawerStore = new DrawerStore(rootStore, {
      type: 'drawer',
      defaultWidth: 'md'
    })
    paneStore = new DrawerStore(rootStore, {
      type: 'pane',
      defaultWidth: 'sm'
    })
  })

  describe('initialization', () => {
    it('should initialize with default values for drawer type', () => {
      const store = new DrawerStore(rootStore, { type: 'drawer' })
      expect(store.type).toBe('drawer')
      expect(store.isOpen).toBe(false)
      expect(store.position).toBe('right')
      expect(store.width).toBe('xl') // Default for drawer
      expect(store.data).toBeNull()
    })

    it('should initialize with default values for pane type', () => {
      const store = new DrawerStore(rootStore, { type: 'pane' })
      expect(store.type).toBe('pane')
      expect(store.isOpen).toBe(false)
      expect(store.position).toBe('right')
      expect(store.width).toBe('lg') // Default for pane
      expect(store.data).toBeNull()
    })

    it('should apply custom default width', () => {
      const store = new DrawerStore(rootStore, {
        type: 'drawer',
        defaultWidth: 'sm'
      })
      expect(store.width).toBe('sm')
    })

    it('should apply custom default position', () => {
      const store = new DrawerStore(rootStore, {
        type: 'drawer',
        defaultPosition: 'left'
      })
      expect(store.position).toBe('left')
    })
  })

  describe('open', () => {
    it('should open the drawer', () => {
      expect(drawerStore.isOpen).toBe(false)
      drawerStore.open()
      expect(drawerStore.isOpen).toBe(true)
    })

    it('should return this for chaining', () => {
      const result = drawerStore.open()
      expect(result).toBe(drawerStore)
    })
  })

  describe('close', () => {
    it('should close the drawer', () => {
      drawerStore.open()
      expect(drawerStore.isOpen).toBe(true)
      drawerStore.close()
      expect(drawerStore.isOpen).toBe(false)
    })

    it('should return this for chaining', () => {
      const result = drawerStore.close()
      expect(result).toBe(drawerStore)
    })
  })

  describe('toggle', () => {
    it('should toggle from closed to open', () => {
      expect(drawerStore.isOpen).toBe(false)
      drawerStore.toggle()
      expect(drawerStore.isOpen).toBe(true)
    })

    it('should toggle from open to closed', () => {
      drawerStore.open()
      expect(drawerStore.isOpen).toBe(true)
      drawerStore.toggle()
      expect(drawerStore.isOpen).toBe(false)
    })

    it('should return this for chaining', () => {
      const result = drawerStore.toggle()
      expect(result).toBe(drawerStore)
    })
  })

  describe('setData', () => {
    it('should set data', () => {
      const testData = { id: '123', value: 'test' }
      paneStore.setData(testData)
      expect(paneStore.data).toEqual(testData)
    })

    it('should clear data with null', () => {
      const testData = { id: '123', value: 'test' }
      paneStore.setData(testData)
      expect(paneStore.data).toEqual(testData)
      paneStore.setData(null)
      expect(paneStore.data).toBeNull()
    })

    it('should return this for chaining', () => {
      const result = paneStore.setData({ test: 'data' })
      expect(result).toBe(paneStore)
    })

    it('should allow chaining with open', () => {
      const testData = { id: '456', value: 'chained' }
      paneStore.setData(testData).open()
      expect(paneStore.data).toEqual(testData)
      expect(paneStore.isOpen).toBe(true)
    })
  })

  describe('setWidth', () => {
    it('should change width', () => {
      expect(drawerStore.width).toBe('md')
      drawerStore.setWidth('lg')
      expect(drawerStore.width).toBe('lg')
    })

    it('should accept all valid width values for drawers', () => {
      const widths: Array<'sm' | 'md' | 'lg' | 'xl'> = ['sm', 'md', 'lg', 'xl']
      widths.forEach(width => {
        drawerStore.setWidth(width)
        expect(drawerStore.width).toBe(width)
      })
    })

    it('should accept all valid width values for panes', () => {
      const widths: Array<'xs' | 'sm' | 'md' | 'lg'> = ['xs', 'sm', 'md', 'lg']
      widths.forEach(width => {
        paneStore.setWidth(width)
        expect(paneStore.width).toBe(width)
      })
    })

    it('should return this for chaining', () => {
      const result = drawerStore.setWidth('xl')
      expect(result).toBe(drawerStore)
    })
  })

  describe('setPosition', () => {
    it('should change position from right to left', () => {
      expect(drawerStore.position).toBe('right')
      drawerStore.setPosition('left')
      expect(drawerStore.position).toBe('left')
    })

    it('should change position from left to right', () => {
      drawerStore.setPosition('left')
      expect(drawerStore.position).toBe('left')
      drawerStore.setPosition('right')
      expect(drawerStore.position).toBe('right')
    })

    it('should return this for chaining', () => {
      const result = drawerStore.setPosition('left')
      expect(result).toBe(drawerStore)
    })
  })

  describe('method chaining', () => {
    it('should support complex chaining operations', () => {
      const testData = { id: '789', name: 'Complex' }
      const result = drawerStore
        .setData(testData)
        .setWidth('xl')
        .setPosition('left')
        .open()

      expect(result).toBe(drawerStore)
      expect(drawerStore.data).toEqual(testData)
      expect(drawerStore.width).toBe('xl')
      expect(drawerStore.position).toBe('left')
      expect(drawerStore.isOpen).toBe(true)
    })
  })

  describe('drawer vs pane behavior', () => {
    it('should maintain separate instances', () => {
      drawerStore.open()
      paneStore.setData({ type: 'pane' }).open()

      expect(drawerStore.isOpen).toBe(true)
      expect(paneStore.isOpen).toBe(true)
      expect(paneStore.data).toEqual({ type: 'pane' })
      expect(drawerStore.type).toBe('drawer')
      expect(paneStore.type).toBe('pane')
    })

    it('should not affect each other when closed', () => {
      drawerStore.open()
      paneStore.open()

      drawerStore.close()
      expect(drawerStore.isOpen).toBe(false)
      expect(paneStore.isOpen).toBe(true)

      paneStore.close()
      expect(paneStore.isOpen).toBe(false)
    })
  })

  describe('type safety with generics', () => {
    it('should maintain type safety for custom data types', () => {
      interface CustomData {
        userId: number
        userName: string
        isActive: boolean
      }

      const typedStore = new DrawerStore<CustomData>(rootStore, {
        type: 'pane'
      })

      const customData: CustomData = {
        userId: 42,
        userName: 'John Doe',
        isActive: true
      }

      typedStore.setData(customData)
      expect(typedStore.data).toEqual(customData)
      expect(typedStore.data?.userId).toBe(42)
      expect(typedStore.data?.userName).toBe('John Doe')
      expect(typedStore.data?.isActive).toBe(true)
    })
  })

  describe('closeRoute', () => {
    it('should return undefined when no closeRoute is provided', () => {
      const store = new DrawerStore(rootStore, { type: 'drawer' })
      expect(store.closeRoute).toBeUndefined()
    })

    it('should return the closeRoute when provided', () => {
      const store = new DrawerStore(rootStore, {
        type: 'drawer',
        closeRoute: '/contracts'
      })
      expect(store.closeRoute).toBe('/contracts')
    })
  })

  describe('closeWithoutNavigation', () => {
    it('should close drawer without navigation', () => {
      const { rootStore } = testContext.createStores()
      const store = new DrawerStore(rootStore, {
        type: 'drawer',
        closeRoute: '/contracts'
      })

      store.open()
      expect(store.isOpen).toBe(true)

      store.closeWithoutNavigation()
      expect(store.isOpen).toBe(false)

      // Verify navigation was not called
      const navigateSpy = rootStore.environment.spies.router.spyFor('navigate')
      expect(navigateSpy).not.toHaveBeenCalled()
    })

    it('should return this for chaining', () => {
      const store = new DrawerStore(rootStore, { type: 'drawer' })
      const result = store.closeWithoutNavigation()
      expect(result).toBe(store)
    })
  })

  describe('isClosing', () => {
    it('should initially be false', () => {
      const { rootStore } = testContext.createStores()
      const store = new DrawerStore(rootStore, {
        type: 'drawer',
        drawerRoute: '/contracts/$contractId/charges'
      })

      expect(store.isClosing).toBe(false)
    })

    it('should be true during syncWithRoute closing transition', async () => {
      const { rootStore } = testContext.createStores()
      const store = new DrawerStore(rootStore, {
        type: 'drawer',
        drawerRoute: '/contracts/123/charges'
      })

      // Open drawer first with a path that matches the drawer route
      await store.syncWithRoute('/contracts/123/charges/456')
      expect(store.isOpen).toBe(true)
      expect(store.isClosing).toBe(false)

      // Start closing by navigating to a path that doesn't match
      const closePromise = store.syncWithRoute('/contracts/123')

      // During the transition, isClosing should be true
      expect(store.isClosing).toBe(true)
      expect(store.isOpen).toBe(false) // Already closed, but isClosing is true

      await closePromise

      // After the drawer close animation duration, isClosing should be false again
      // The duration is 300ms (DRAWER_CLOSE_ANIMATION_DURATION)
      await new Promise(resolve => setTimeout(resolve, 350))
      expect(store.isClosing).toBe(false)
    })
  })

  describe('syncWithRoute', () => {
    describe('without drawerRoute configured', () => {
      it('should do nothing when drawerRoute is not set', async () => {
        const { rootStore } = testContext.createStores()
        const store = new DrawerStore(rootStore, { type: 'drawer' })

        await store.syncWithRoute('/any/path')

        expect(store.isOpen).toBe(false)
      })
    })

    describe('with drawerRoute configured', () => {
      it('should open drawer when on drawer route', async () => {
        const { rootStore } = testContext.createStores()
        const store = new DrawerStore(rootStore, {
          type: 'drawer',
          drawerRoute: '/contracts/123/charges'
        })

        await store.syncWithRoute('/contracts/123/charges/456')

        expect(store.isOpen).toBe(true)
      })

      it('should not open drawer when not on drawer route', async () => {
        const { rootStore } = testContext.createStores()
        const store = new DrawerStore(rootStore, {
          type: 'drawer',
          drawerRoute: '/contracts/123/charges'
        })

        await store.syncWithRoute('/contracts/123')

        expect(store.isOpen).toBe(false)
      })

      it('should close drawer when navigating away from drawer route', async () => {
        const { rootStore } = testContext.createStores()
        const store = new DrawerStore(rootStore, {
          type: 'drawer',
          drawerRoute: '/contracts/123/charges'
        })

        // Open drawer
        await store.syncWithRoute('/contracts/123/charges/456')
        expect(store.isOpen).toBe(true)

        // Navigate away
        await store.syncWithRoute('/contracts/123')
        expect(store.isOpen).toBe(false)
      })

      it('should not affect drawer state when already closed and not on drawer route', async () => {
        const { rootStore } = testContext.createStores()
        const store = new DrawerStore(rootStore, {
          type: 'drawer',
          drawerRoute: '/contracts/123/charges'
        })

        expect(store.isOpen).toBe(false)

        await store.syncWithRoute('/contracts/123')

        expect(store.isOpen).toBe(false)
      })

      it('should not affect drawer state when already open and still on drawer route', async () => {
        const { rootStore } = testContext.createStores()
        const store = new DrawerStore(rootStore, {
          type: 'drawer',
          drawerRoute: '/contracts/123/charges'
        })

        await store.syncWithRoute('/contracts/123/charges/456')
        expect(store.isOpen).toBe(true)

        await store.syncWithRoute('/contracts/123/charges/789')
        expect(store.isOpen).toBe(true)
      })

      it('should queue pending open when trying to open while closing', async () => {
        const { rootStore } = testContext.createStores()
        const store = new DrawerStore(rootStore, {
          type: 'drawer',
          drawerRoute: '/contracts/123/charges'
        })

        // Open drawer
        await store.syncWithRoute('/contracts/123/charges/456')
        expect(store.isOpen).toBe(true)

        // Start closing
        const closePromise = store.syncWithRoute('/contracts/123')
        expect(store.isClosing).toBe(true)

        // Try to open another drawer while closing
        await store.syncWithRoute('/contracts/123/charges/789')

        // Wait for close to complete (DRAWER_CLOSE_ANIMATION_DURATION is 300ms)
        await closePromise
        await new Promise(resolve => setTimeout(resolve, 350))

        // The pending open should have been processed
        expect(store.isOpen).toBe(true)
        expect(store.isClosing).toBe(false)
      })
    })
  })
})
