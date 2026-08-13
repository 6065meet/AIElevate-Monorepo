import { beforeEach, describe, expect, it } from 'vitest'
import { createTestContext } from '@/src/test/createTestContext'

// Covers UserStore core logic, localStorage, and auto-login block

describe('UserStore', () => {
  const testContext = createTestContext()
  let userStore: any
  let rootStore: any
  let environment: any

  beforeEach(() => {
    testContext.restoreAll()
    environment = testContext.createEnvironment()
    ;({ userStore, rootStore } = testContext.createStores())
    // Clear localStorage for each test
    localStorage.clear()
  })

  it('should set and get user', () => {
    const user = { id: '1', name: 'Test User', email: 'test@example.com' }
    userStore.setUser(user)
    expect(userStore.user).toEqual(user)
    expect(localStorage.getItem('user')).toContain('Test User')
  })

  it('should clear user on setUser(null)', () => {
    userStore.setUser({ id: '1', name: 'Test User', email: 'test@example.com' })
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
