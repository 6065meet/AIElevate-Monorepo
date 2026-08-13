import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import type { ComponentProps } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ContextStores from '@/src/contexts/ContextStores'
import { BaseStore } from '@/src/stores/BaseStore'
import { createTestContext } from '@/src/test/createTestContext'
import { ClaimFlowEncounterDetailsUtilityBar } from './ClaimFlowEncounterDetailsUtilityBar'

const testContext = createTestContext()

function createRouteStore(
  overrides: Omit<
    ComponentProps<typeof ClaimFlowEncounterDetailsUtilityBar>['routeStore'],
    keyof BaseStore
  >
): ComponentProps<typeof ClaimFlowEncounterDetailsUtilityBar>['routeStore'] {
  const { rootStore } = testContext.createStores()

  return Object.assign(new BaseStore(rootStore, null), overrides)
}

function renderWithRootStore(
  routeStore: ComponentProps<
    typeof ClaimFlowEncounterDetailsUtilityBar
  >['routeStore']
) {
  return render(
    <ContextStores.Provider value={routeStore.rootStore}>
      <QueryClientProvider
        client={routeStore.rootStore.environment.queryClient}
      >
        <ClaimFlowEncounterDetailsUtilityBar routeStore={routeStore} />
      </QueryClientProvider>
    </ContextStores.Provider>
  )
}

describe('ClaimFlowEncounterDetailsUtilityBar', () => {
  beforeEach(() => {
    testContext.restoreAll()
  })

  it('renders the copy action for a loaded encounter id', () => {
    const routeStore = createRouteStore({
      encounter: {
        id: '001',
        status: 'approved',
        appealDeadline: '2026-06-20'
      },
      encounterTitle: 'Encounter 001',
      navigateBack: vi.fn()
    })

    renderWithRootStore(routeStore)

    expect(
      screen.getByRole('heading', { name: 'Encounter 001' })
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Copy' })).toBeInTheDocument()
  })

  it('hides the copy action while the encounter id is unavailable', () => {
    const routeStore = createRouteStore({
      encounter: null,
      encounterTitle: 'Encounter common.loading',
      navigateBack: vi.fn()
    })

    renderWithRootStore(routeStore)

    expect(
      screen.getByRole('heading', { name: 'Encounter common.loading' })
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Copy' })
    ).not.toBeInTheDocument()
  })
})
