// @vitest-environment happy-dom

import { QueryClientProvider } from '@tanstack/react-query'
import { RouterContextProvider } from '@tanstack/react-router'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { RecoveryTimelineDomain } from '@/library-common-resources/validators/domains/RecoveryTimeline'
import ContextStores from '@/src/contexts/ContextStores'
import type { TestEnvironment } from '@/src/environment/createTestEnvironment'
import { LoaderStore } from '@/src/stores/LoaderStore'
import type { RootStore } from '@/src/stores/RootStore'
import { createTestContext } from '@/src/test/createTestContext'
import { ClaimFlowRecoveryTimelineCard } from './ClaimFlowRecoveryTimelineCard'

const timeline = {
  currency: 'USD',
  range: { from: '2026-01-01', to: '2026-01-02', granularity: 'day' },
  summary: { allowedAmount: 200, recoveredAmount: 100, recoveryRate: 0.5 },
  claims: [
    {
      id: 'claim-1',
      claimId: 'CLAIM-1',
      date: '2026-01-01',
      billedAmount: 200,
      deniedAmount: 100,
      recoveredAmount: 100
    }
  ],
  serviceLines: [
    {
      id: 'service-1',
      label: 'CPT-1',
      claimId: 'CLAIM-1',
      points: [{ date: '2026-01-01', recoveredAmount: 100 }]
    }
  ]
} satisfies RecoveryTimelineDomain.RecoveryTimelineResponse

describe('ClaimFlowRecoveryTimelineCard', () => {
  const testContext = createTestContext()
  let rootStore: RootStore<TestEnvironment>

  beforeEach(() => {
    testContext.restoreAll()
    rootStore = testContext.createStores().rootStore
  })

  function renderTimelineCard(): void {
    const timelineLoader = new LoaderStore(rootStore)

    render(
      <ContextStores.Provider value={rootStore}>
        <QueryClientProvider client={rootStore.environment.queryClient}>
          <RouterContextProvider router={rootStore.environment.router}>
            <ClaimFlowRecoveryTimelineCard
              timeline={timeline}
              timelineLoader={timelineLoader}
              showServiceLineControls
            />
          </RouterContextProvider>
        </QueryClientProvider>
      </ContextStores.Provider>
    )
  }

  it('renders service-line data only when the user enables it', async () => {
    renderTimelineCard()

    expect(screen.queryByText('CPT-1')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('switch', { name: 'Show Service Lines' }))

    expect(await screen.findByText('CPT-1')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('switch', { name: 'Show Service Lines' }))

    await waitFor(() => {
      expect(screen.queryByText('CPT-1')).not.toBeInTheDocument()
    })
  })

  it('returns to the aggregate timeline when every service is deselected', async () => {
    renderTimelineCard()

    fireEvent.click(screen.getByRole('switch', { name: 'Show Service Lines' }))

    expect(await screen.findByText('CPT-1')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Clear selection' }))

    await waitFor(() => {
      expect(screen.queryByText('CPT-1')).not.toBeInTheDocument()
    })
  })
})
