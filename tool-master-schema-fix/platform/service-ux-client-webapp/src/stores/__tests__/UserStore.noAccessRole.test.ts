import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { USER_ROLES } from '@/src/constants/UserRoles'
import { createTestContext } from '@/src/test/createTestContext'

describe('UserStore - no_access role detection', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  it('should automatically logout when user is assigned no_access role', async () => {
    const stores = testContext.createStores()
    const { userStore } = stores

    // Mock the logout REST API call
    const logoutApiSpy =
      stores.rootStore.environment.spies.restService.spyFor('logout')
    logoutApiSpy.mockResolvedValue(undefined)

    // Spy on the logout method
    const logoutSpy = vi.spyOn(userStore, 'logout')

    // Mock window.location.href setter - preserve search and hash to avoid i18next errors
    let redirectUrl = ''
    const locationSetter = vi.fn((value: string) => {
      redirectUrl = value
    })

    // Ensure window.location.search and window.location.hash exist for i18next
    if (!window.location.search) {
      Object.defineProperty(window.location, 'search', {
        value: '',
        writable: true,
        configurable: true
      })
    }
    if (!window.location.hash) {
      Object.defineProperty(window.location, 'hash', {
        value: '',
        writable: true,
        configurable: true
      })
    }

    Object.defineProperty(window.location, 'href', {
      set: locationSetter,
      get: () => redirectUrl,
      configurable: true
    })

    // Set up a regular user
    const normalUser: UserDomain.UserAccount = {
      name: 'Test User',
      email: 'test@example.com',
      roles: [USER_ROLES.VIEWER],
      active: true
    }

    userStore.setUser(normalUser)

    // Verify logout hasn't been called yet
    expect(logoutSpy).not.toHaveBeenCalled()
    // Verify auto-login is not disabled initially
    expect(userStore.isAutoLoginDisabled).toBe(false)

    // Simulate the user being assigned no_access role (as would happen from profile polling)
    const userWithNoAccess: UserDomain.UserAccount = {
      ...normalUser,
      roles: [USER_ROLES.NO_ACCESS]
    }

    userStore.setUser(userWithNoAccess)

    // Give the reaction time to trigger and logout to complete
    await new Promise(resolve => setTimeout(resolve, 100))

    // Verify logout was called automatically
    expect(logoutSpy).toHaveBeenCalledOnce()
    // Verify auto-login was disabled to prevent infinite loop
    expect(userStore.isAutoLoginDisabled).toBe(true)
    // Verify redirect to login page with access_denied error
    expect(redirectUrl).toBe('/login?error=access_denied')
  })

  it('should not logout when user has valid roles', async () => {
    const { userStore } = testContext.createStores()

    // Spy on the logout method
    const logoutSpy = vi.spyOn(userStore, 'logout')

    // Set up users with different valid roles
    const adminUser: UserDomain.UserAccount = {
      name: 'Admin User',
      email: 'admin@example.com',
      roles: [USER_ROLES.ADMIN],
      active: true
    }

    userStore.setUser(adminUser)

    // Change to another valid role
    const contributorUser: UserDomain.UserAccount = {
      ...adminUser,
      roles: [USER_ROLES.CONTRIBUTOR]
    }

    userStore.setUser(contributorUser)

    // Give time for any potential reaction
    await new Promise(resolve => setTimeout(resolve, 10))

    // Verify logout was NOT called
    expect(logoutSpy).not.toHaveBeenCalled()
  })

  it('should not logout if already logging out', async () => {
    const { userStore } = testContext.createStores()

    // Spy on the logout method
    const logoutSpy = vi.spyOn(userStore, 'logout')

    // Set up a user
    const user: UserDomain.UserAccount = {
      name: 'Test User',
      email: 'test@example.com',
      roles: [USER_ROLES.VIEWER],
      active: true
    }

    userStore.setUser(user)

    // Manually set isLoggingOut to true
    userStore.setIsLoggingOut(true)

    // Now assign no_access role
    const userWithNoAccess: UserDomain.UserAccount = {
      ...user,
      roles: [USER_ROLES.NO_ACCESS]
    }

    userStore.setUser(userWithNoAccess)

    // Give time for any potential reaction
    await new Promise(resolve => setTimeout(resolve, 10))

    // Verify logout was NOT called again (already logging out)
    expect(logoutSpy).not.toHaveBeenCalled()
  })

  it('should not logout when user is null', async () => {
    const { userStore } = testContext.createStores()

    // Spy on the logout method
    const logoutSpy = vi.spyOn(userStore, 'logout')

    // Set user to null
    userStore.setUser(null)

    // Give time for any potential reaction
    await new Promise(resolve => setTimeout(resolve, 10))

    // Verify logout was NOT called
    expect(logoutSpy).not.toHaveBeenCalled()
  })
})
