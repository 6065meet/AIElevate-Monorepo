import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import type { ComponentProps } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ContextStores from '@/src/contexts/ContextStores'
import { BaseStore } from '@/src/stores/BaseStore'
import { createTestContext } from '@/src/test/createTestContext'
import { ClaimFlowClaimDetailsUtilityBar } from './ClaimFlowClaimDetailsUtilityBar'

const testContext = createTestContext()

function createRouteStore(
  overrides: Omit<
    ComponentProps<typeof ClaimFlowClaimDetailsUtilityBar>['routeStore'],
    keyof BaseStore
  >
): ComponentProps<typeof ClaimFlowClaimDetailsUtilityBar>['routeStore'] {
  const { rootStore } = testContext.createStores()

  return Object.assign(new BaseStore(rootStore, null), overrides)
}

function renderWithRootStore(
  routeStore: ComponentProps<
    typeof ClaimFlowClaimDetailsUtilityBar
  >['routeStore']
) {
  return render(
    <ContextStores.Provider value={routeStore.rootStore}>
      <QueryClientProvider
        client={routeStore.rootStore.environment.queryClient}
      >
        <ClaimFlowClaimDetailsUtilityBar routeStore={routeStore} />
      </QueryClientProvider>
    </ContextStores.Provider>
  )
}

describe('ClaimFlowClaimDetailsUtilityBar', () => {
  beforeEach(() => {
    testContext.restoreAll()
  })

  it('renders the copy action for a loaded claim id', () => {
    const routeStore = createRouteStore({
      claim: {
        id: '001'
      },
      claimTitle: 'Claim 001',
      claimStatus: 'approved',
      claimAppealDaysUntilDue: null,
      navigateBack: vi.fn()
    })

    renderWithRootStore(routeStore)

    expect(
      screen.getByRole('heading', { name: 'Claim 001' })
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Copy' })).toBeInTheDocument()
  })

  it('hides the copy action while the claim id is unavailable', () => {
    const routeStore = createRouteStore({
      claim: null,
      claimTitle: 'Claim common.loading',
      claimStatus: 'approved',
      claimAppealDaysUntilDue: null,
      navigateBack: vi.fn()
    })

    renderWithRootStore(routeStore)

    expect(
      screen.getByRole('heading', { name: 'Claim common.loading' })
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Copy' })
    ).not.toBeInTheDocument()
  })
})
