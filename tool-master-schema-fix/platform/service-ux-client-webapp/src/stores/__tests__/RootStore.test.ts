import { beforeEach, describe, expect, it } from 'vitest'
import { SiteMode } from '@/src/enums/SiteMode'
import { createTestContext } from '@/src/test/createTestContext'

describe('RootStore', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  describe('siteMode computed property', () => {
    it('should return UNDETERMINED when stores are not initialized', () => {
      const { rootStore } = testContext.createStores()

      // Mock isStoresInitialized to return false
      Object.defineProperty(rootStore, 'isStoresInitialized', {
        get: () => false,
        configurable: true
      })

      expect(rootStore.siteMode).toBe(SiteMode.UNDETERMINED)
    })

    it('should return UNDETERMINED when user store is loading', () => {
      const { rootStore, userStore } = testContext.createStores()

      userStore.setIsLoading(true)

      expect(rootStore.siteMode).toBe(SiteMode.UNDETERMINED)
    })

    it('should return NORMAL when not loading', () => {
      const { rootStore, userStore } = testContext.createStores()

      userStore.setIsLoading(false)

      expect(rootStore.siteMode).toBe(SiteMode.NORMAL)
    })

    it('should remain NORMAL when the user is cleared (auth state no longer drives siteMode)', () => {
      const { rootStore, userStore } = testContext.createStores()

      userStore.setIsLoading(false)
      expect(rootStore.siteMode).toBe(SiteMode.NORMAL)

      // Clearing the user must not flip the app into onboarding mode — the API
      // 503 redirect is the onboarding trigger, not the authentication state.
      userStore.setUser(null)
      expect(rootStore.siteMode).toBe(SiteMode.NORMAL)
    })

    it('should react to changes in loading state', () => {
      const { rootStore, userStore } = testContext.createStores()

      // When loading
      userStore.setIsLoading(true)
      expect(rootStore.siteMode).toBe(SiteMode.UNDETERMINED)

      // When not loading
      userStore.setIsLoading(false)
      expect(rootStore.siteMode).toBe(SiteMode.NORMAL)
    })
  })
})
