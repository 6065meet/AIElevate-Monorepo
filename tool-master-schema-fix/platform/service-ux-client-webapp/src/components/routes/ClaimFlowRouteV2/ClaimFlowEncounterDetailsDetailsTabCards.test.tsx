import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterContextProvider
} from '@tanstack/react-router'
import { render, screen } from '@testing-library/react'
import type { ComponentProps } from 'react'
import { beforeEach, describe, expect, it } from 'vitest'
import { createTestContext } from '@/src/test/createTestContext'
import { wrapper } from '@/src/test/TestWrapper'
import { getTruePayContractStandardChargesLocation } from '@/src/utils/truePayNavigation'
import { ClaimFlowEncounterDetailsDetailsTabCards } from './ClaimFlowEncounterDetailsDetailsTabCards'

interface RouteStoreOverrides {
  contractId?: string | null
  procedureCodes?: string[]
}

function createRouteStore({
  contractId = null,
  procedureCodes = []
}: RouteStoreOverrides = {}): ComponentProps<
  typeof ClaimFlowEncounterDetailsDetailsTabCards
>['routeStore'] {
  // Kept cast (end of literal): the cards only read the fields stubbed here;
  // a real route store would require the full RootStore graph for no
  // behavioral gain.
  return {
    encounter: {
      id: 'ENC-001',
      matchType: 'unique',
      payer: { id: 'payer-1', name: 'Aetna' },
      patientId: 'PAT-001',
      patientName: 'Alex Doe',
      providerNpi: '1234567890',
      dateOfService: '2024-01-20T00:00:00.000Z',
      billedAmount: 325,
      allowedAmount: 281,
      paidAmount: 190,
      deniedAmount: 91,
      potentialAmount: 34,
      lastUpdated: '2024-01-22T00:00:00.000Z',
      deniedServicesCount: 1,
      servicesCount: 2,
      status: 'created'
    },
    detailsTabContractId: contractId,
    detailsTabContractName: null,
    detailsTabDenialCodeItems: [],
    contractStandardChargesLocation: getTruePayContractStandardChargesLocation({
      contractId,
      codes: procedureCodes
    }),
    allowedAmountContractsByPayerLocation: null,
    contractNameLoader: {
      isLoading: false,
      isError: false,
      error: null
    },
    timeline: null,
    timelineLoader: {
      isLoading: false,
      isError: false,
      error: null
    }
  } as unknown as ComponentProps<
    typeof ClaimFlowEncounterDetailsDetailsTabCards
  >['routeStore']
}

function renderDetailsCards(
  routeStore: ComponentProps<
    typeof ClaimFlowEncounterDetailsDetailsTabCards
  >['routeStore']
): void {
  const rootRoute = createRootRoute()
  const contractsRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/true-pay/contracts',
    component: () => null
  })
  const contractDetailsRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/true-pay/contract-details/$contractId',
    component: () => null
  })
  const contractStandardChargesRoute = createRoute({
    getParentRoute: () => contractDetailsRoute,
    path: '/standard-charges',
    component: () => null
  })

  const router = createRouter({
    routeTree: rootRoute.addChildren([
      contractsRoute,
      contractDetailsRoute.addChildren([contractStandardChargesRoute])
    ]),
    history: createMemoryHistory({ initialEntries: ['/true-pay/contracts'] })
  })

  render(
    <RouterContextProvider router={router}>
      <ClaimFlowEncounterDetailsDetailsTabCards routeStore={routeStore} />
    </RouterContextProvider>,
    { wrapper }
  )
}

describe('ClaimFlowEncounterDetailsDetailsTabCards', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  it('shows a descriptive fallback when no related contract is available', () => {
    renderDetailsCards(createRouteStore())

    expect(screen.queryByRole('link')).not.toBeInTheDocument()
    expect(
      screen.getByText('No related contract available')
    ).toBeInTheDocument()
  })

  it('links the contract and allowed amount actions to the same contract standard charges page filtered by procedure codes', () => {
    renderDetailsCards(
      createRouteStore({
        contractId: 'PPO-2025-MED',
        procedureCodes: ['99213', '99214']
      })
    )

    const contractLink = screen.getByRole('link', { name: /PPO-2025-MED/ })
    const allowedAmountLink = screen.getByRole('link', {
      name: 'View standard charges'
    })
    const expectedHref =
      '/true-pay/contract-details/PPO-2025-MED/standard-charges?codes=%5B%2299213%22%2C%2299214%22%5D'

    expect(contractLink).toHaveAttribute('href', expectedHref)
    expect(allowedAmountLink).toHaveAttribute('href', expectedHref)
  })
})
