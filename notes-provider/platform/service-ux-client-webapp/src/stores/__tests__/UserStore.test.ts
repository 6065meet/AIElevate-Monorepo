import { beforeEach, describe, expect, it } from 'vitest'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { createTestContext } from '@/src/test/createTestContext'
import type { UserStore } from '../UserStore'

// Covers UserStore core logic, localStorage, and auto-login block

describe('UserStore', () => {
  const testContext = createTestContext()
  let userStore: UserStore

  beforeEach(() => {
    testContext.restoreAll()
    testContext.createEnvironment()
    ;({ userStore } = testContext.createStores())
    // Clear localStorage for each test
    localStorage.clear()
  })

  it('should set and get user', () => {
    const user: UserDomain.UserAccount = {
      name: 'Test User',
      email: 'test@example.com',
      roles: ['role_viewer'],
      active: true
    }
    userStore.setUser(user)
    expect(userStore.user).toEqual(user)
    expect(localStorage.getItem('user')).toContain('Test User')
  })

  it('should clear user on setUser(null)', () => {
    const user: UserDomain.UserAccount = {
      name: 'Test User',
      email: 'test@example.com',
      roles: ['role_viewer'],
      active: true
    }
    userStore.setUser(user)
    userStore.setUser(null)
    expect(userStore.user).toBeNull()
    expect(localStorage.getItem('user')).toBeNull()
  })

  it('should set and get loading state', () => {
    userStore.setIsLoading(true)
    expect(userStore.isLoading).toBe(true)
    userStore.setIsLoading(false)
    expect(userStore.isLoading).toBe(false)
  })

  it('should set and get logging out state', () => {
    userStore.setIsLoggingOut(true)
    expect(userStore.isLoggingOut).toBe(true)
    userStore.setIsLoggingOut(false)
    expect(userStore.isLoggingOut).toBe(false)
  })
})
