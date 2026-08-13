import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ProductSetupDomain } from '@/library-common-resources/validators/domains/ProductSetup'
import { createFetchClientResponse } from '@/src-onboarding/test/createFetchClientResponse'
import { createTestContext } from '@/src-onboarding/test/createTestContext'
import { getApiUrl } from '@/src-onboarding/types/endpoints'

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

const statusResponse: ProductSetupDomain.ProductSetupStatusResponse = {
  elastic_connected: true,
  on_prem: null,
  has_config: true,
  hosts: ['https://example.local'],
  bootstrap_status: 'complete',
  bootstrap_error: null,
  elastic_reconnect_error: null,
  egress_ip: '0.0.0.0'
}

/**
 * Covers public product setup config, status, and admin-email flows.
 */
describe('ProductSetupStore', () => {
  const testContext = createTestContext()

  /**
   * Restores shared test context before each test.
   */
  beforeEach(() => {
    testContext.restoreAll()
    window.history.replaceState({}, '', '/')
  })

  /**
   * Verifies config fetch updates observable state and derived getters.
   */
  it('fetches product setup config and exposes derived admin-email state', async () => {
    const environment = testContext.createEnvironment()
    const fetchGetSpy = environment.spies.fetchClient.spyFor('get')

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

    const { productSetupStore } = testContext.createStores()

    await productSetupStore.fetchProductSetupConfig()
    await productSetupStore.fetchProductSetupAdminEmail()

    expect(productSetupStore.fetchProductSetupConfigFlags.isSuccess).toBe(true)
    expect(productSetupStore.productSetupConfig).toEqual(configResponse)
    expect(productSetupStore.isProductSetupAdminUserDefined).toBe(true)
    expect(productSetupStore.maskedProductSetupAdminEmail).toContain('@')
    expect(productSetupStore.maskedProductSetupAdminEmail).not.toBe(
      configResponse.admin_email
    )
  })

  /**
   * Verifies invalid stored admin-email payloads fall back to manual email entry.
   */
  it('treats invalid_admin_email config fetch errors as a prompt to show the email form', async () => {
    const environment = testContext.createEnvironment()
    const fetchGetSpy = environment.spies.fetchClient.spyFor('get')

    fetchGetSpy.mockImplementation(async url => {
      if (url === getApiUrl('/api/product-setup/config')) {
        throw {
          response: {
            data: {
              type: 'ValidationError',
              error: 'Validation error',
              meta: {
                upstreamPayload:
                  '{"detail":{"code_error":"invalid_admin_email","detail":"Invalid es-admin-email."}}'
              }
            }
          }
        }
      }

      throw new Error(`Unexpected GET request: ${url}`)
    })

    const { productSetupStore } = testContext.createStores()

    await productSetupStore.fetchProductSetupConfig()

    expect(productSetupStore.fetchProductSetupConfigFlags.isSuccess).toBe(true)
    expect(productSetupStore.fetchProductSetupConfigFlags.isError).toBe(false)
    expect(productSetupStore.productSetupConfig).toBeNull()
    expect(productSetupStore.isProductSetupAdminUserDefined).toBe(false)
  })

  /**
   * Verifies status fetch populates store state and reset clears it.
   */
  it('fetches product setup status and can reset cached status', async () => {
    const environment = testContext.createEnvironment()
    const fetchGetSpy = environment.spies.fetchClient.spyFor('get')

    fetchGetSpy.mockImplementation(async url => {
      if (url === getApiUrl('/api/product-setup/status')) {
        return createFetchClientResponse(statusResponse)
      }

      throw new Error(`Unexpected GET request: ${url}`)
    })

    const { productSetupStore } = testContext.createStores()

    await productSetupStore.fetchProductSetupStatus()

    expect(productSetupStore.fetchProductSetupStatusFlags.isSuccess).toBe(true)
    expect(productSetupStore.productSetupStatus).toEqual(statusResponse)

    productSetupStore.resetProductSetupStatus()

    expect(productSetupStore.productSetupStatus).toBeNull()
  })

  /**
   * Verifies saving the admin email returns backend success.
   */
  it('saves the admin email and marks the request successful', async () => {
    const environment = testContext.createEnvironment()
    const fetchPostSpy = environment.spies.fetchClient.spyFor('post')

    fetchPostSpy.mockImplementation(async url => {
      if (url === getApiUrl('/api/product-setup/admin-email')) {
        return createFetchClientResponse<ProductSetupDomain.ProductSetupResponse>(
          {
            ok: true
          }
        )
      }

      throw new Error(`Unexpected POST request: ${url}`)
    })

    const { productSetupStore } = testContext.createStores()

    const result = await productSetupStore.saveAdminEmail(
      'setup-admin@company.com'
    )

    expect(result).toBe(true)
    expect(productSetupStore.saveProductSetupAdminEmailFlags.isSuccess).toBe(
      true
    )
    expect(fetchPostSpy).toHaveBeenCalledWith(
      getApiUrl('/api/product-setup/admin-email'),
      { admin_email: 'setup-admin@company.com' }
    )
  })

  /**
   * Verifies failed admin-email saves surface an error and return false.
   */
  it('fails saving the admin email when the request rejects', async () => {
    const environment = testContext.createEnvironment()
    const fetchPostSpy = environment.spies.fetchClient.spyFor('post')
    const loggerErrorSpy = vi.spyOn(environment.logger, 'error')

    fetchPostSpy.mockRejectedValue(new Error('save failed'))
    loggerErrorSpy.mockImplementation(() => {})

    const { productSetupStore } = testContext.createStores()

    const result = await productSetupStore.saveAdminEmail(
      'setup-admin@company.com'
    )

    expect(result).toBe(false)
    expect(productSetupStore.saveProductSetupAdminEmailFlags.isError).toBe(true)
    expect(productSetupStore.saveProductSetupAdminEmailFlags.errorMessage).toBe(
      'save failed'
    )
    expect(loggerErrorSpy).toHaveBeenCalledOnce()
  })
})
