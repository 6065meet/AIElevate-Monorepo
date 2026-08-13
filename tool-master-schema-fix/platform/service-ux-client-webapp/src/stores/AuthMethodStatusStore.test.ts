import { beforeEach, describe, expect, it } from 'vitest'
import type { LoginDomain } from '@/library-common-resources/validators/domains/Login'
import { createTestContext } from '@/src/test/createTestContext'

describe('AuthMethodStatusStore', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  it('should initialize with login methods', async () => {
    const environment = testContext.createEnvironment()
    const { authMethodStatusStore } = testContext.createStores()

    const mockLoginMethods: LoginDomain.LoginMethod[] = [
      {
        id: 'email',
        name: 'Email',
        description: 'Magic Link authentication',
        active: true
      },
      {
        id: 'microsoft',
        name: 'Microsoft',
        description: 'Microsoft OAuth',
        active: false
      }
    ]

    // Mock the API responses
    environment.spies.authMethodRestService
      .spyFor('getAuthMethodStatus')
      .mockResolvedValueOnce({ active: true })
      .mockResolvedValueOnce({ active: false })

    await authMethodStatusStore.initialize(mockLoginMethods)

    expect(authMethodStatusStore.authMethods).toHaveLength(2)
    expect(authMethodStatusStore.enabledMethodsCount).toBe(1)
    expect(authMethodStatusStore.getAuthMethodStatus('email')?.active).toBe(
      true
    )
    expect(authMethodStatusStore.getAuthMethodStatus('microsoft')?.active).toBe(
      false
    )
  })

  it('should prevent disabling the last enabled method', async () => {
    const environment = testContext.createEnvironment()
    const { authMethodStatusStore } = testContext.createStores()

    const mockLoginMethods: LoginDomain.LoginMethod[] = [
      {
        id: 'email',
        name: 'Email',
        description: 'Magic Link authentication',
        active: true
      }
    ]

    environment.spies.authMethodRestService
      .spyFor('getAuthMethodStatus')
      .mockResolvedValue({ active: true })

    await authMethodStatusStore.initialize(mockLoginMethods)

    const result = await authMethodStatusStore.setAuthMethodActive(
      'email',
      false
    )

    expect(result).toBe(false)
  })

  it('should successfully set auth method status', async () => {
    const environment = testContext.createEnvironment()
    const { authMethodStatusStore } = testContext.createStores()

    const mockLoginMethods: LoginDomain.LoginMethod[] = [
      {
        id: 'email',
        name: 'Email',
        description: 'Magic Link authentication',
        active: true
      },
      {
        id: 'microsoft',
        name: 'Microsoft',
        description: 'Microsoft OAuth',
        active: false
      }
    ]

    environment.spies.authMethodRestService
      .spyFor('getAuthMethodStatus')
      .mockResolvedValueOnce({ active: true })
      .mockResolvedValueOnce({ active: false })

    environment.spies.authMethodRestService
      .spyFor('putAuthMethodStatus')
      .mockResolvedValue(undefined)

    await authMethodStatusStore.initialize(mockLoginMethods)

    const result = await authMethodStatusStore.setAuthMethodActive(
      'microsoft',
      true
    )

    expect(result).toBe(true)
  })

  it('should set hasError=true and return false if setAuthMethodActive API fails', async () => {
    const environment = testContext.createEnvironment()
    const { authMethodStatusStore } = testContext.createStores()

    const mockLoginMethods: LoginDomain.LoginMethod[] = [
      { id: 'email', name: 'Email', description: '', active: true },
      { id: 'microsoft', name: 'Microsoft', description: '', active: true }
    ]
    environment.spies.authMethodRestService
      .spyFor('getAuthMethodStatus')
      .mockResolvedValueOnce({ active: true })
      .mockResolvedValueOnce({ active: true })
    await authMethodStatusStore.initialize(mockLoginMethods)

    environment.spies.authMethodRestService
      .spyFor('putAuthMethodStatus')
      .mockRejectedValue(new Error('fail'))
    // Try to disable 'microsoft' (not the last enabled method)
    const result = await authMethodStatusStore.setAuthMethodActive(
      'microsoft',
      false
    )
    expect(result).toBe(false)
    expect(
      authMethodStatusStore.getAuthMethodStatus('microsoft')?.hasError
    ).toBe(true)
    expect(
      authMethodStatusStore.getAuthMethodStatus('microsoft')?.isLoading
    ).toBe(false)
  })

  it('should set hasError=true if getAuthMethodStatus fails during initialize', async () => {
    const environment = testContext.createEnvironment()
    const { authMethodStatusStore } = testContext.createStores()
    const mockLoginMethods: LoginDomain.LoginMethod[] = [
      { id: 'email', name: 'Email', description: '', active: true }
    ]
    environment.spies.authMethodRestService
      .spyFor('getAuthMethodStatus')
      .mockRejectedValue(new Error('fail'))
    await authMethodStatusStore.initialize(mockLoginMethods)
    expect(authMethodStatusStore.getAuthMethodStatus('email')?.hasError).toBe(
      true
    )
    expect(authMethodStatusStore.getAuthMethodStatus('email')?.isLoading).toBe(
      false
    )
  })

  it('should set isLoading true during API call and false after', async () => {
    const environment = testContext.createEnvironment()
    const { authMethodStatusStore } = testContext.createStores()
    const mockLoginMethods: LoginDomain.LoginMethod[] = [
      { id: 'email', name: 'Email', description: '', active: true }
    ]
    let resolve: (value: { active: boolean }) => void = () => {}
    const promise = new Promise<{ active: boolean }>(r => {
      resolve = r
    })
    environment.spies.authMethodRestService
      .spyFor('getAuthMethodStatus')
      .mockReturnValue(promise)
    const p = authMethodStatusStore.initialize(mockLoginMethods)
    expect(authMethodStatusStore.getAuthMethodStatus('email')?.isLoading).toBe(
      true
    )
    resolve({ active: true })
    await p
    expect(authMethodStatusStore.getAuthMethodStatus('email')?.isLoading).toBe(
      false
    )
  })

  it('should return null for getAuthMethodStatus on unknown id', () => {
    const { authMethodStatusStore } = testContext.createStores()
    expect(authMethodStatusStore.getAuthMethodStatus('not-exist')).toBeNull()
  })

  it('should save Entra ID configuration through the auth method REST service', async () => {
    const environment = testContext.createEnvironment()
    const { authMethodStatusStore } = testContext.createStores()

    environment.spies.authMethodRestService
      .spyFor('saveEntraIdConfiguration')
      .mockResolvedValue({ message: 'saved' })

    const result = await authMethodStatusStore.saveEntraIdConfiguration({
      tenantId: 'tenant-id',
      clientId: 'client-id',
      clientSecret: 'client-secret'
    })

    expect(result).toBe(true)
    expect(
      environment.spies.authMethodRestService.spyFor('saveEntraIdConfiguration')
    ).toHaveBeenCalledWith({
      tenantId: 'tenant-id',
      clientId: 'client-id',
      clientSecret: 'client-secret'
    })
  })

  it('canDisableMethod returns true for inactive method', async () => {
    const environment = testContext.createEnvironment()
    const { authMethodStatusStore } = testContext.createStores()

    environment.spies.authMethodRestService
      .spyFor('getAuthMethodStatus')
      .mockResolvedValue({ active: false })

    await authMethodStatusStore.initialize([
      { id: 'email', name: 'Email', description: '', active: false }
    ])

    expect(authMethodStatusStore.canDisableMethod('email')).toBe(true)
  })
})
