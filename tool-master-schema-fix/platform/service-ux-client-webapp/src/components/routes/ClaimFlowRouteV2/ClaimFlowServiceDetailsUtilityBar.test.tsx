import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import type { ComponentProps } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ContextStores from '@/src/contexts/ContextStores'
import { BaseStore } from '@/src/stores/BaseStore'
import { createTestContext } from '@/src/test/createTestContext'
import { ClaimFlowServiceDetailsUtilityBar } from './ClaimFlowServiceDetailsUtilityBar'

const testContext = createTestContext()

function createRouteStore(
  overrides: Omit<
    ComponentProps<typeof ClaimFlowServiceDetailsUtilityBar>['routeStore'],
    keyof BaseStore
  >
): ComponentProps<typeof ClaimFlowServiceDetailsUtilityBar>['routeStore'] {
  const { rootStore } = testContext.createStores()

  return Object.assign(new BaseStore(rootStore, null), overrides)
}

function renderWithRootStore(
  routeStore: ComponentProps<
    typeof ClaimFlowServiceDetailsUtilityBar
  >['routeStore']
) {
  return render(
    <ContextStores.Provider value={routeStore.rootStore}>
      <QueryClientProvider
        client={routeStore.rootStore.environment.queryClient}
      >
        <ClaimFlowServiceDetailsUtilityBar routeStore={routeStore} />
      </QueryClientProvider>
    </ContextStores.Provider>
  )
}

describe('ClaimFlowServiceDetailsUtilityBar', () => {
  beforeEach(() => {
    testContext.restoreAll()
  })

  it('renders the copy action for a loaded service id', () => {
    const routeStore = createRouteStore({
      service: {
        id: '001'
      },
      serviceTitle: 'Service 001',
      serviceAppealStatus: 'approved',
      serviceAppealDaysUntilDue: null,
      navigateBack: vi.fn()
    })

    renderWithRootStore(routeStore)

    expect(
      screen.getByRole('heading', { name: 'Service 001' })
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Copy' })).toBeInTheDocument()
  })

  it('hides the copy action while the service id is unavailable', () => {
    const routeStore = createRouteStore({
      service: null,
      serviceTitle: 'Service common.loading',
      serviceAppealStatus: 'approved',
      serviceAppealDaysUntilDue: null,
      navigateBack: vi.fn()
    })

    renderWithRootStore(routeStore)

    expect(
      screen.getByRole('heading', { name: 'Service common.loading' })
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Copy' })
    ).not.toBeInTheDocument()
  })
})
