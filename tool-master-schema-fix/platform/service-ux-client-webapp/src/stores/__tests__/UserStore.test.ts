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

  it('should persist and clear auto-login disable flag', () => {
    userStore.setIsAutoLoginDisabled(true)

    expect(userStore.isAutoLoginDisabled).toBe(true)
    expect(localStorage.getItem('disableAutoLogin')).toBe('true')

    userStore.setIsAutoLoginDisabled(false)

    expect(userStore.isAutoLoginDisabled).toBe(false)
    expect(localStorage.getItem('disableAutoLogin')).toBeNull()
  })
})
