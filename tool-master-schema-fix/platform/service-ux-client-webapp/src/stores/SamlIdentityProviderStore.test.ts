import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type {
  SamlTestConnectionPayload,
  SamlTestStartResponse
} from '@/src/libs/RestService/SamlRestService'
import { createTestContext } from '@/src/test/createTestContext'

type Deferred<T> = {
  promise: Promise<T>
  resolve: (value: T) => void
}

/**
 * Creates a promise that a test can resolve at a controlled point.
 */
function createDeferred<T>(): Deferred<T> {
  let resolvePromise: ((value: T) => void) | undefined
  const promise = new Promise<T>(resolve => {
    resolvePromise = resolve
  })

  return {
    promise,
    resolve: value => {
      if (!resolvePromise) {
        throw new Error('Deferred promise was not initialized.')
      }

      resolvePromise(value)
    }
  }
}

/**
 * Creates a real browser window for the popup API without navigation side effects.
 */
function createTestTab(): { frame: HTMLIFrameElement; testTab: Window } {
  const frame = document.createElement('iframe')
  document.body.append(frame)

  const testTab = frame.contentWindow
  if (!testTab) {
    throw new Error('Test popup window was not created.')
  }

  return { frame, testTab }
}

describe('SamlIdentityProviderStore', () => {
  const testContext = createTestContext()
  const payload = {
    entity_id: 'https://idp.example.com',
    sso_url: 'https://idp.example.com/sso',
    certificate: 'certificate',
    slo_url: null
  } satisfies SamlTestConnectionPayload
  const startResponse = {
    redirectUrl: 'about:blank#saml-test',
    testId: '123e4567-e89b-12d3-a456-426614174000'
  } satisfies SamlTestStartResponse

  beforeEach(() => {
    testContext.restoreAll()
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.clearAllTimers()
    vi.useRealTimers()
  })

  it('ignores a delayed test-start response after the drawer is dismissed', async () => {
    const stores = testContext.createStores()
    const environment = stores.rootStore.environment
    const startRequest = createDeferred<SamlTestStartResponse>()
    const { frame, testTab } = createTestTab()

    testContext.getMocker()(window, 'open').mockReturnValue(testTab)
    environment.spies.samlRestService
      .spyFor('startSamlTest')
      .mockReturnValue(startRequest.promise)

    stores.samlConfigurationStore.idpDrawerStore.open()
    stores.samlIdentityProviderStore.startConnectionTest(payload)

    await stores.samlConfigurationStore.idpDrawerStore.requestClose()
    startRequest.resolve(startResponse)
    await startRequest.promise
    await Promise.resolve()

    expect(stores.samlIdentityProviderStore.testState).toBe('idle')
    expect(
      environment.spies.samlRestService.spyFor('getSamlTestStatus')
    ).not.toHaveBeenCalled()

    frame.remove()
  })

  it('ignores a delayed clear response after the drawer is dismissed', async () => {
    const stores = testContext.createStores()
    const environment = stores.rootStore.environment
    const clearRequest = createDeferred<void>()
    const { frame, testTab } = createTestTab()

    testContext.getMocker()(window, 'open').mockReturnValue(testTab)
    environment.spies.samlRestService
      .spyFor('startSamlTest')
      .mockResolvedValue(startResponse)
    environment.spies.samlRestService
      .spyFor('getSamlTestStatus')
      .mockResolvedValue({
        status: 'success',
        loginEmail: 'saml.user@example.com'
      })
    environment.spies.samlRestService
      .spyFor('clearSamlTestResult')
      .mockReturnValue(clearRequest.promise)

    stores.samlConfigurationStore.idpDrawerStore.open()
    stores.samlIdentityProviderStore.startConnectionTest(payload)
    await Promise.resolve()

    await vi.advanceTimersByTimeAsync(2000)
    await Promise.resolve()

    expect(
      environment.spies.samlRestService.spyFor('clearSamlTestResult')
    ).toHaveBeenCalledWith(startResponse.testId)

    await stores.samlConfigurationStore.idpDrawerStore.requestClose()
    clearRequest.resolve()
    await clearRequest.promise
    await Promise.resolve()

    expect(stores.samlIdentityProviderStore.testState).toBe('idle')

    frame.remove()
  })

  it('accepts a successful connection test without an optional login email', async () => {
    const stores = testContext.createStores()
    const environment = stores.rootStore.environment
    const { frame, testTab } = createTestTab()

    testContext.getMocker()(window, 'open').mockReturnValue(testTab)
    environment.spies.samlRestService
      .spyFor('startSamlTest')
      .mockResolvedValue(startResponse)
    environment.spies.samlRestService
      .spyFor('getSamlTestStatus')
      .mockResolvedValue({ status: 'success' })
    environment.spies.samlRestService
      .spyFor('clearSamlTestResult')
      .mockResolvedValue(undefined)

    stores.samlIdentityProviderStore.startConnectionTest(payload)
    await Promise.resolve()
    await vi.advanceTimersByTimeAsync(2000)
    await Promise.resolve()

    expect(stores.samlIdentityProviderStore.testState).toBe('success')
    expect(stores.samlIdentityProviderStore.testError).toBeNull()

    frame.remove()
  })

  it('preserves an IdP error when the test popup has closed', async () => {
    const stores = testContext.createStores()
    const environment = stores.rootStore.environment
    const { frame, testTab } = createTestTab()

    testContext.getMocker()(window, 'open').mockReturnValue(testTab)
    environment.spies.samlRestService
      .spyFor('startSamlTest')
      .mockResolvedValue(startResponse)
    environment.spies.samlRestService
      .spyFor('getSamlTestStatus')
      .mockResolvedValue({
        status: 'error',
        message: 'The identity provider rejected the request.'
      })

    stores.samlIdentityProviderStore.startConnectionTest(payload)
    await Promise.resolve()
    testTab.close()
    await vi.advanceTimersByTimeAsync(2000)
    await Promise.resolve()

    expect(stores.samlIdentityProviderStore.testState).toBe('error')
    expect(stores.samlIdentityProviderStore.testError).toBe(
      'The identity provider rejected the request.'
    )

    frame.remove()
  })
})
