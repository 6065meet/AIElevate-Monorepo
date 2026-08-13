import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ProductSetupDomain } from '@/library-common-resources/validators/domains/ProductSetup'
import { createFetchClientResponse } from '@/src-onboarding/test/createFetchClientResponse'
import { createTestContext } from '@/src-onboarding/test/createTestContext'
import { getApiUrl } from '@/src-onboarding/types/endpoints'

const defaultConfigResponse: ProductSetupDomain.ProductSetupConfigResponse = {
  source: 'akv',
  admin_email: 'alexis.mineaud@ailevate.com',
  config: {
    host: 'https://example.local',
    basic_user: 'elastic',
    ca_certs: '',
    verify_certs: true,
    request_timeout: 30
  }
}

const defaultStatusResponse: ProductSetupDomain.ProductSetupStatusResponse = {
  elastic_connected: false,
  on_prem: null,
  has_config: false,
  hosts: [],
  bootstrap_status: 'in_progress',
  bootstrap_error: null,
  elastic_reconnect_error: null,
  egress_ip: '0.0.0.0'
}

const okResponse: ProductSetupDomain.ProductSetupResponse = { ok: true }
const bootstrapFailureMessage =
  'Product initialization did not complete successfully. This can happen for several reasons. Click Retry initialization to try again.'

describe('DatastoreStore', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
    window.history.replaceState({}, '', '/')
    vi.useRealTimers()
  })

  it('hydrates datastore form from existing config', async () => {
    const environment = testContext.createEnvironment()
    const fetchGetSpy = environment.spies.fetchClient.spyFor('get')

    fetchGetSpy.mockImplementation(async url => {
      if (url === getApiUrl('/api/product-setup/config')) {
        return createFetchClientResponse(defaultConfigResponse)
      }

      if (url === getApiUrl('/api/product-setup/status')) {
        return createFetchClientResponse(defaultStatusResponse)
      }

      throw new Error(`Unexpected GET request: ${url}`)
    })

    const { datastoreStore, productSetupStore } = testContext.createStores()

    await productSetupStore.fetchProductSetupConfig()
    await productSetupStore.fetchProductSetupStatus()

    datastoreStore.hydrateFormFromProductSetupConfig(
      productSetupStore.productSetupConfig
    )

    expect(datastoreStore.form.getValue('host')).toBe('https://example.local')
    expect(datastoreStore.form.getValue('basicUser')).toBe('elastic')
    expect(datastoreStore.form.getValue('basicPass')).toBe('')
    expect(datastoreStore.form.getValue('caCerts')).toBe('')
  })

  it('marks initial state loaded when config fields are empty strings', async () => {
    const environment = testContext.createEnvironment()
    const fetchGetSpy = environment.spies.fetchClient.spyFor('get')
    const configResponse: ProductSetupDomain.ProductSetupConfigResponse = {
      source: 'akv',
      admin_email: 'admin@company.com',
      config: {
        host: '',
        basic_user: '',
        ca_certs: '',
        verify_certs: true,
        request_timeout: 30
      }
    }
    const statusResponse: ProductSetupDomain.ProductSetupStatusResponse = {
      elastic_connected: false,
      on_prem: null,
      has_config: false,
      hosts: [],
      bootstrap_status: 'not_started',
      bootstrap_error: null,
      elastic_reconnect_error: null,
      egress_ip: '0.0.0.0'
    }

    fetchGetSpy.mockImplementation(async url => {
      if (url === getApiUrl('/api/product-setup/config')) {
        return createFetchClientResponse(configResponse)
      }

      if (url === getApiUrl('/api/product-setup/status')) {
        return createFetchClientResponse(statusResponse)
      }

      throw new Error(`Unexpected GET request: ${url}`)
    })

    const { datastoreStore, productSetupStore } = testContext.createStores()

    await productSetupStore.fetchProductSetupConfig()
    await productSetupStore.fetchProductSetupStatus()

    datastoreStore.hydrateFormFromProductSetupConfig(
      productSetupStore.productSetupConfig
    )

    expect(datastoreStore.form.getValue('host')).toBe('')
    expect(datastoreStore.form.getValue('basicUser')).toBe('')
    expect(datastoreStore.form.getValue('basicPass')).toBe('')
    expect(datastoreStore.form.getValue('caCerts')).toBe('')
  })

  it('posts the expected apply payload shape', async () => {
    const environment = testContext.createEnvironment()
    const fetchGetSpy = environment.spies.fetchClient.spyFor('get')
    const fetchPostSpy = environment.spies.fetchClient.spyFor('post')
    let applyPayload: unknown = null

    fetchGetSpy.mockImplementation(async url => {
      if (url === getApiUrl('/api/product-setup/config')) {
        return createFetchClientResponse(defaultConfigResponse)
      }

      if (url === getApiUrl('/api/product-setup/status')) {
        return createFetchClientResponse({
          ...defaultStatusResponse,
          has_config: true,
          bootstrap_status: 'complete'
        })
      }

      throw new Error(`Unexpected GET request: ${url}`)
    })

    fetchPostSpy.mockImplementation(async (url, body) => {
      if (url === getApiUrl('/api/product-setup/config/test')) {
        return createFetchClientResponse(okResponse)
      }

      if (url === getApiUrl('/api/product-setup/config/apply')) {
        applyPayload = body

        return createFetchClientResponse(okResponse)
      }

      throw new Error(`Unexpected POST request: ${url}`)
    })

    const { datastoreStore, productSetupStore } = testContext.createStores()

    await productSetupStore.fetchProductSetupConfig()

    datastoreStore.form.setValue('host', 'http://localhost:9200')
    datastoreStore.form.setValue('basicUser', 'elastic')
    datastoreStore.form.setValue('basicPass', 'elastic_password')
    datastoreStore.form.setValue('caCerts', '-----BEGIN CERTIFICATE-----')

    datastoreStore.startBootstrap(datastoreStore.getApplyPayload())

    // Let promises settle
    await Promise.resolve()
    await Promise.resolve()

    expect(applyPayload).toEqual({
      host: 'http://localhost:9200',
      username: 'elastic',
      password: 'elastic_password',
      certificate: '-----BEGIN CERTIFICATE-----'
    })
  })

  it('keeps bootstrap loading until product setup completes', async () => {
    vi.useFakeTimers()

    const environment = testContext.createEnvironment()
    const fetchGetSpy = environment.spies.fetchClient.spyFor('get')
    const fetchPostSpy = environment.spies.fetchClient.spyFor('post')
    let statusCallCount = 0

    fetchPostSpy.mockImplementation(async url => {
      if (url === getApiUrl('/api/product-setup/config/test')) {
        return createFetchClientResponse(okResponse)
      }

      if (url === getApiUrl('/api/product-setup/config/apply')) {
        return createFetchClientResponse(okResponse)
      }

      throw new Error(`Unexpected POST request: ${url}`)
    })

    fetchGetSpy.mockImplementation(async url => {
      if (url === getApiUrl('/api/product-setup/config')) {
        return createFetchClientResponse({
          ...defaultConfigResponse,
          admin_email: 'admin@company.com'
        })
      }

      if (url === getApiUrl('/api/product-setup/status')) {
        statusCallCount += 1

        return createFetchClientResponse({
          ...defaultStatusResponse,
          elastic_connected: true,
          has_config: true,
          hosts: ['https://example.local'],
          bootstrap_status: statusCallCount === 1 ? 'in_progress' : 'complete'
        })
      }

      throw new Error(`Unexpected GET request: ${url}`)
    })

    const { datastoreStore, productSetupStore } = testContext.createStores()

    datastoreStore.startBootstrap()

    // Let the /config/test response settle
    await Promise.resolve()
    await Promise.resolve()

    expect(datastoreStore.applyBootstrapFlags.isLoading).toBe(true)
    expect(productSetupStore.productSetupStatus?.bootstrap_status).toBe(
      'in_progress'
    )

    await vi.advanceTimersByTimeAsync(2000)

    expect(datastoreStore.applyBootstrapFlags.isSuccess).toBe(true)
    expect(productSetupStore.productSetupStatus?.bootstrap_status).toBe(
      'complete'
    )
  })

  it('locks onboarding navigation while bootstrap is loading or in progress', async () => {
    const environment = testContext.createEnvironment()
    const fetchGetSpy = environment.spies.fetchClient.spyFor('get')

    fetchGetSpy.mockImplementation(async url => {
      if (url === getApiUrl('/api/product-setup/status')) {
        return createFetchClientResponse({
          ...defaultStatusResponse,
          elastic_connected: true,
          has_config: true,
          hosts: ['https://example.local'],
          bootstrap_status: 'in_progress'
        })
      }

      throw new Error(`Unexpected GET request: ${url}`)
    })

    const { datastoreStore, productSetupStore } = testContext.createStores()

    expect(datastoreStore.isBootstrapNavigationLocked).toBe(false)

    datastoreStore.applyBootstrapFlags.startLoading()

    expect(datastoreStore.isBootstrapNavigationLocked).toBe(true)

    datastoreStore.applyBootstrapFlags.success()
    await productSetupStore.fetchProductSetupStatus()

    expect(datastoreStore.isBootstrapNavigationLocked).toBe(true)
  })

  it('starts polling product setup status without waiting for apply to resolve', async () => {
    vi.useFakeTimers()

    const environment = testContext.createEnvironment()
    const fetchGetSpy = environment.spies.fetchClient.spyFor('get')
    const fetchPostSpy = environment.spies.fetchClient.spyFor('post')
    let statusCallCount = 0
    let applyCalled = false

    fetchPostSpy.mockImplementation(async url => {
      if (url === getApiUrl('/api/product-setup/config/test')) {
        return createFetchClientResponse(okResponse)
      }

      if (url === getApiUrl('/api/product-setup/config/apply')) {
        applyCalled = true

        // Never resolve — simulate a slow /apply
        return new Promise(() => {
          /* never settles */
        })
      }

      throw new Error(`Unexpected POST request: ${url}`)
    })

    fetchGetSpy.mockImplementation(async url => {
      if (url === getApiUrl('/api/product-setup/status')) {
        statusCallCount += 1

        return createFetchClientResponse(defaultStatusResponse)
      }

      throw new Error(`Unexpected GET request: ${url}`)
    })

    const { datastoreStore } = testContext.createStores()

    datastoreStore.startBootstrap()

    // Let /config/test and /status settle
    await Promise.resolve()
    await Promise.resolve()
    await Promise.resolve()

    // Apply was fired
    expect(applyCalled).toBe(true)
    // Status polling started immediately — doesn't wait for /apply
    expect(statusCallCount).toBe(1)
    expect(datastoreStore.applyBootstrapFlags.isLoading).toBe(true)

    datastoreStore.stopBootstrapPolling()
  })

  it('fails bootstrap when product setup status returns a bootstrap error', async () => {
    vi.useFakeTimers()

    const environment = testContext.createEnvironment()
    const fetchGetSpy = environment.spies.fetchClient.spyFor('get')
    const fetchPostSpy = environment.spies.fetchClient.spyFor('post')
    let statusCallCount = 0

    fetchPostSpy.mockImplementation(async url => {
      if (url === getApiUrl('/api/product-setup/config/test')) {
        return createFetchClientResponse(okResponse)
      }

      if (url === getApiUrl('/api/product-setup/config/apply')) {
        return createFetchClientResponse(okResponse)
      }

      throw new Error(`Unexpected POST request: ${url}`)
    })

    fetchGetSpy.mockImplementation(async url => {
      if (url === getApiUrl('/api/product-setup/config')) {
        return createFetchClientResponse({
          ...defaultConfigResponse,
          admin_email: 'admin@company.com'
        })
      }

      if (url === getApiUrl('/api/product-setup/status')) {
        statusCallCount += 1

        return createFetchClientResponse({
          ...defaultStatusResponse,
          elastic_connected: true,
          has_config: true,
          hosts: ['https://example.local'],
          bootstrap_status: statusCallCount === 1 ? 'in_progress' : 'error',
          bootstrap_error:
            statusCallCount === 1 ? null : 'Bootstrap failed on backend.'
        })
      }

      throw new Error(`Unexpected GET request: ${url}`)
    })

    const { datastoreStore } = testContext.createStores()

    datastoreStore.startBootstrap()

    // Let /config/test and first /status settle
    await Promise.resolve()
    await Promise.resolve()

    await vi.advanceTimersByTimeAsync(2000)

    expect(datastoreStore.applyBootstrapFlags.isError).toBe(true)
    expect(datastoreStore.applyBootstrapFlags.errorMessage).toBe(
      bootstrapFailureMessage
    )
  })
})
