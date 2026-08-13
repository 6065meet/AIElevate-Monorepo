import { act, render, waitFor } from '@testing-library/react'
import type { PropsWithChildren } from 'react'
import { ErrorBoundary } from 'react-error-boundary'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import ContextStores from '@/src/contexts/ContextStores'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import type { Stores } from '@/src/stores/types'
import { createTestContext } from '@/src/test/createTestContext'
import { InitData } from './InitData'

describe('InitData', () => {
  const testContext = createTestContext()
  let stores: Stores<TestEnvironment>

  const mockUser: UserDomain.UserAccount = {
    name: 'Test User',
    email: 'test@example.com',
    roles: ['role_viewer'],
    active: true
  }

  function Wrapper({ children }: PropsWithChildren) {
    return (
      <ContextStores.Provider value={stores.rootStore}>
        <ErrorBoundary fallbackRender={() => null}>{children}</ErrorBoundary>
      </ContextStores.Provider>
    )
  }

  beforeEach(() => {
    testContext.restoreAll()
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn()
      }))
    )
    localStorage.clear()
    stores = testContext.createStores()
    localStorage.setItem('user', JSON.stringify(mockUser))
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('waits for profile validation before initializing authenticated stores', async () => {
    const organizationsInitSpy = vi
      .spyOn(stores.organizationsStore, 'init')
      .mockResolvedValue(undefined)

    vi.spyOn(stores.dashboardStore, 'init').mockImplementation(() => undefined)
    vi.spyOn(stores.accountsStore, 'init').mockResolvedValue(undefined)
    vi.spyOn(stores.claimFlowStore, 'init').mockImplementation(() => undefined)
    vi.spyOn(
      stores.dataPollerStore,
      'initializeOrganizationStatusRecoverySync'
    ).mockImplementation(() => undefined)
    vi.spyOn(
      stores.dataPollerStore,
      'stopOrganizationStatusPoller'
    ).mockImplementation(() => undefined)
    vi.spyOn(stores.rbacStore, 'userCanAccessRoute').mockReturnValue(false)

    render(
      <Wrapper>
        <InitData>
          <div>ready</div>
        </InitData>
      </Wrapper>
    )

    await waitFor(() => {
      expect(stores.userStore.isAuthenticated).toBe(true)
    })

    expect(stores.userStore.hasValidatedAuthenticatedSession).toBe(false)
    expect(organizationsInitSpy).not.toHaveBeenCalled()

    act(() => {
      stores.userStore.setHasValidatedAuthenticatedSession(true)
    })

    await waitFor(() => {
      expect(organizationsInitSpy).toHaveBeenCalledTimes(1)
    })
  })
})
