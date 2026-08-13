import type { NavigateFunction } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { RootStore } from '@/src-onboarding/stores/RootStore'
import { createTestContext } from '@/src-onboarding/test/createTestContext'

/**
 * Covers root store wiring and navigation behavior.
 */
describe('RootStore', () => {
  const testContext = createTestContext()

  /**
   * Restores shared test context before each test.
   */
  beforeEach(() => {
    testContext.restoreAll()
  })

  /**
   * Verifies the root store exposes child stores wired to the same root instance.
   */
  it('creates child stores that share the same root store', () => {
    const rootStore = new RootStore(testContext.createEnvironment())

    expect(rootStore.stores.rootStore).toBe(rootStore)
    expect(rootStore.stores.authStore.rootStore).toBe(rootStore)
    expect(rootStore.stores.productSetupStore.rootStore).toBe(rootStore)
    expect(rootStore.stores.datastoreStore.rootStore).toBe(rootStore)
  })

  /**
   * Verifies navigate throws until the router navigation function is provided.
   */
  it('throws when navigate is called before a navigate function is set', () => {
    const rootStore = new RootStore(testContext.createEnvironment())

    expect(() => {
      rootStore.navigate('/login')
    }).toThrow('Navigate function is not set in RootStore.')
  })

  /**
   * Verifies navigate delegates to the stored router function with replace support.
   */
  it('navigates using the provided navigation function', () => {
    const environment = testContext.createEnvironment()
    const rootStore = new RootStore(environment)
    const navigateSpy = vi.fn()
    const loggerDebugSpy = vi.spyOn(environment.logger, 'debug')
    const navigateFn: NavigateFunction = navigateSpy

    loggerDebugSpy.mockImplementation(() => {})

    rootStore.setNavigateFn(navigateFn)
    rootStore.navigate('/initialization', { replace: true })

    expect(navigateSpy).toHaveBeenCalledWith('/initialization', {
      replace: true
    })
  })

  /**
   * Verifies redirects to the current route are skipped.
   */
  it('skips navigating when the target matches the current route', () => {
    const environment = testContext.createEnvironment()
    const rootStore = new RootStore(environment)
    const navigateSpy = vi.fn()
    const loggerDebugSpy = vi.spyOn(environment.logger, 'debug')
    const navigateFn: NavigateFunction = navigateSpy

    loggerDebugSpy.mockImplementation(() => {})

    rootStore.setNavigateFn(navigateFn)
    rootStore.setCurrentRoute('/login')
    rootStore.navigate('/login')

    expect(navigateSpy).not.toHaveBeenCalled()
    expect(loggerDebugSpy).toHaveBeenCalledWith(
      'Skipping redirect to current route',
      '/login'
    )
  })
})
