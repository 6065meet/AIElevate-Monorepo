import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ProductSetupDomain } from '@/library-common-resources/validators/domains/ProductSetup'
import { createFetchClientResponse } from '@/src-onboarding/test/createFetchClientResponse'
import { createTestContext } from '@/src-onboarding/test/createTestContext'
import { getApiUrl } from '@/src-onboarding/types/endpoints'

describe('AuthStore', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
    window.history.replaceState({}, '', '/')
  })

  it('loads profile and stays unauthenticated when user is missing', async () => {
    const environment = testContext.createEnvironment()
    const fetchGetSpy = environment.spies.fetchClient.spyFor('get')
    const profileResponse: ProductSetupDomain.ProductSetupProfileResponse = null

    fetchGetSpy.mockResolvedValue(createFetchClientResponse(profileResponse))

    const { authStore } = testContext.createStores()

    await authStore.fetchUserProfile()

    expect(authStore.fetchUserProfileFlags.isSuccess).toBe(true)
    expect(authStore.profileResponse).toBeNull()
    expect(authStore.isAuthenticated).toBe(false)
  })

  it('marks user authenticated when profile has an email', async () => {
    const environment = testContext.createEnvironment()
    const fetchGetSpy = environment.spies.fetchClient.spyFor('get')
    const profileResponse: ProductSetupDomain.ProductSetupProfileResponse = {
      user: {
        email: 'setup-admin@company.com'
      }
    }

    fetchGetSpy.mockImplementation(async url => {
      if (url === getApiUrl('/api/product-setup/profile')) {
        return createFetchClientResponse(profileResponse)
      }

      return createFetchClientResponse<ProductSetupDomain.ProductSetupProfileResponse>(
        null
      )
    })

    const { authStore } = testContext.createStores()

    await authStore.fetchUserProfile()

    expect(authStore.isAuthenticated).toBe(true)
    expect(authStore.maskedAdminEmail).toContain('@')
  })

  it('requests magic-link code using product setup admin email', async () => {
    const environment = testContext.createEnvironment()
    const fetchGetSpy = environment.spies.fetchClient.spyFor('get')
    const fetchPostSpy = environment.spies.fetchClient.spyFor('post')
    const configResponse: ProductSetupDomain.ProductSetupConfigResponse = {
      source: 'akv',
      admin_email: 'setup-admin@company.com',
      config: {
        host: 'https://example.local',
        basic_user: 'elastic',
        ca_certs: '',
        verify_certs: true,
        request_timeout: 30
      }
    }
    const postResponse: ProductSetupDomain.ProductSetupResponse = { ok: true }

    fetchGetSpy.mockImplementation(async url => {
      if (url === getApiUrl('/api/product-setup/config')) {
        return createFetchClientResponse(configResponse)
      }

      if (url === getApiUrl('/api/product-setup/admin-email')) {
        return createFetchClientResponse({
          admin_email: configResponse.admin_email
        })
      }

      throw new Error(`Unexpected GET request: ${url}`)
    })

    fetchPostSpy.mockImplementation(async url => {
      if (url === getApiUrl('/api/product-setup/request-magic-link')) {
        return createFetchClientResponse(postResponse)
      }

      throw new Error(`Unexpected POST request: ${url}`)
    })

    const { authStore, productSetupStore } = testContext.createStores()

    await productSetupStore.fetchProductSetupAdminEmail()

    await authStore.sendMagicLinkCode()

    expect(authStore.sendMagicLinkFlags.isSuccess).toBe(true)
    expect(
      fetchPostSpy.mock.calls.some(
        call =>
          typeof call[0] === 'string' &&
          call[0] === getApiUrl('/api/product-setup/request-magic-link') &&
          typeof call[1] === 'object' &&
          call[1] !== null &&
          'email' in call[1] &&
          call[1].email === 'setup-admin@company.com'
      )
    ).toBe(true)
  })

  it('sets verification flags on successful code verification', async () => {
    const environment = testContext.createEnvironment()
    const fetchGetSpy = environment.spies.fetchClient.spyFor('get')

    fetchGetSpy.mockImplementation(async url => {
      if (
        url ===
        getApiUrl('/api/product-setup/verify-magic-link?code={token}&xhr=1', {
          token: '123456'
        })
      ) {
        return createFetchClientResponse<null>(null)
      }

      throw new Error(`Unexpected GET request: ${url}`)
    })

    const { authStore } = testContext.createStores()

    authStore.formStore.setValue('code', '123456')

    await authStore.verifyCode()

    expect(authStore.verifyCodeVerificationFlags.isSuccess).toBe(true)
  })

  it('resets state on logout success', async () => {
    const environment = testContext.createEnvironment()
    const fetchGetSpy = environment.spies.fetchClient.spyFor('get')

    fetchGetSpy.mockImplementation(async url => {
      if (url === getApiUrl('/api/product-setup/logout')) {
        return createFetchClientResponse<null>(null, {
          status: 204,
          statusText: 'No Content'
        })
      }

      throw new Error(`Unexpected GET request: ${url}`)
    })

    const { authStore } = testContext.createStores()
    authStore.formStore.setValue('adminEmail', 'setup-admin@company.com')
    authStore.formStore.setValue('code', '123456')

    await authStore.logout()

    expect(authStore.profileResponse).toBeNull()
    expect(authStore.formStore.getValue('adminEmail')).toBe('')
    expect(authStore.formStore.getValue('code')).toBe('')
    expect(authStore.fetchUserProfileFlags.isIdle).toBe(true)
  })

  it('still resets state on logout failure', async () => {
    const environment = testContext.createEnvironment()
    const fetchGetSpy = environment.spies.fetchClient.spyFor('get')
    const loggerErrorSpy = vi.spyOn(environment.logger, 'error')

    fetchGetSpy.mockImplementation(async url => {
      if (url === getApiUrl('/api/product-setup/logout')) {
        throw new Error('logout failed')
      }

      throw new Error(`Unexpected GET request: ${url}`)
    })

    loggerErrorSpy.mockImplementation(() => {})

    const { authStore } = testContext.createStores()

    authStore.formStore.setValue('adminEmail', 'setup-admin@company.com')
    authStore.formStore.setValue('code', '123456')

    await authStore.logout()

    expect(authStore.profileResponse).toBeNull()
    expect(authStore.formStore.getValue('adminEmail')).toBe('')
    expect(authStore.formStore.getValue('code')).toBe('')
    expect(loggerErrorSpy).toHaveBeenCalledOnce()
  })
})
