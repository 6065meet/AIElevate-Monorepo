import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createFixture } from '@/library-common-resources/testing/utils'
import { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { createTestContext } from '@/src/test/createTestContext'
import { handleCreate } from './EmailDigestRoute.handlers'

const testContext = createTestContext()

beforeEach(() => {
  testContext.restoreAll()
})

function injectToastSpy(): ReturnType<typeof vi.fn> {
  const toastSpy = vi
    .fn()
    .mockReturnValue({ id: 'test', dismiss: vi.fn(), update: vi.fn() })
  const environment = testContext.createEnvironment()

  // _setToastFunctions is a no-op in the test environment, so assign the
  // (optional, mutable) property directly.
  environment.toastFunctions = {
    toast: toastSpy,
    dismiss: vi.fn(),
    toasts: []
  }

  return toastSpy
}

describe('EmailDigestRoute.handlers handleCreate', () => {
  it('shows an error and does not navigate when no organizations are available', async () => {
    const toastSpy = injectToastSpy()
    const environment = testContext.createEnvironment()
    const { emailDigestStore } = testContext.createStores()
    const navigateSpy = environment.spies.router.spyFor('navigate')

    environment.spies.restService
      .spyFor('getOrganizationList')
      .mockResolvedValue([])
    await emailDigestStore.rootStore.stores.organizationsStore.init()

    handleCreate(emailDigestStore)()

    expect(toastSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        description: 'No organizations available',
        variant: 'destructive'
      })
    )
    expect(navigateSpy).not.toHaveBeenCalled()
  })

  it('navigates to the create route when organizations are available', async () => {
    const environment = testContext.createEnvironment()
    const { emailDigestStore } = testContext.createStores()
    const navigateSpy = environment.spies.router.spyFor('navigate')

    environment.spies.restService
      .spyFor('getOrganizationList')
      .mockResolvedValue([
        createFixture(OrganizationDomain.validators.OrganizationSummarySchema)
      ])
    await emailDigestStore.rootStore.stores.organizationsStore.init()

    handleCreate(emailDigestStore)()

    expect(navigateSpy).toHaveBeenCalledWith({ to: '/email-digest/create' })
  })
})
