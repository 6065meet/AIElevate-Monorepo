import { beforeEach, describe, expect, it } from 'vitest'
import type { LoginDomain } from '@/library-common-resources/validators/domains/Login'
import { createTestContext } from '@/src/test/createTestContext'

describe('AuthMethodStatusStore integration', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  it('should enable and disable multiple methods and update enabledMethodsCount', async () => {
    const environment = testContext.createEnvironment()
    const { authMethodStatusStore } = testContext.createStores()
    const mockLoginMethods: LoginDomain.LoginMethod[] = [
      { id: 'email', name: 'Email', description: '', active: true },
      { id: 'microsoft', name: 'Microsoft', description: '', active: false },
      { id: 'google', name: 'Google', description: '', active: false }
    ]
    environment.spies.authMethodRestService
      .spyFor('getAuthMethodStatus')
      .mockResolvedValueOnce({ active: true })
      .mockResolvedValueOnce({ active: false })
      .mockResolvedValueOnce({ active: false })
    await authMethodStatusStore.initialize(mockLoginMethods)
    expect(authMethodStatusStore.enabledMethodsCount).toBe(1)
    environment.spies.authMethodRestService
      .spyFor('putAuthMethodStatus')
      .mockResolvedValue(undefined)
    await authMethodStatusStore.setAuthMethodActive('microsoft', true)
    expect(authMethodStatusStore.getAuthMethodStatus('microsoft')?.active).toBe(
      true
    )
    expect(authMethodStatusStore.enabledMethodsCount).toBe(2)
    await authMethodStatusStore.setAuthMethodActive('email', false)
    expect(authMethodStatusStore.getAuthMethodStatus('email')?.active).toBe(
      false
    )
    expect(authMethodStatusStore.enabledMethodsCount).toBe(1)
  })

  it('should not allow disabling the last enabled method', async () => {
    const environment = testContext.createEnvironment()
    const { authMethodStatusStore } = testContext.createStores()
    const mockLoginMethods: LoginDomain.LoginMethod[] = [
      { id: 'email', name: 'Email', description: '', active: true }
    ]
    environment.spies.authMethodRestService
      .spyFor('getAuthMethodStatus')
      .mockResolvedValue({ active: true })
    await authMethodStatusStore.initialize(mockLoginMethods)
    environment.spies.authMethodRestService
      .spyFor('putAuthMethodStatus')
      .mockResolvedValue(undefined)
    const result = await authMethodStatusStore.setAuthMethodActive(
      'email',
      false
    )
    expect(result).toBe(false)
    expect(authMethodStatusStore.getAuthMethodStatus('email')?.active).toBe(
      true
    )
  })
})
