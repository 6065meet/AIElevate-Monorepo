import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { ClaimFlowServiceDetailsRouteStore } from '@/src/stores/ClaimFlowServiceDetailsRouteStore'
import { createTestContext } from '@/src/test/createTestContext'
import { wrapper } from '@/src/test/TestWrapper'
import { getTruePayContractStandardChargesLocation } from '@/src/utils/truePayNavigation'
import { ClaimFlowServiceAmountsCard } from './ClaimFlowServiceAmountsCard'

function setGetterValue<T>(
  target: object,
  propertyName: string,
  value: T
): void {
  Object.defineProperty(target, propertyName, {
    configurable: true,
    get: () => value
  })
}

interface RouteStoreOverrides {
  contractId?: string | null
  procedureCodes?: string[]
}

function createRouteStore(
  // Partial keeps fixtures minimal: the card only reads `payment`, and the
  // stubbed getter below does not care about the remaining Service fields.
  serviceDetails: Partial<
    NonNullable<ClaimFlowServiceDetailsRouteStore['serviceDetails']>
  > | null,
  { contractId = null, procedureCodes = [] }: RouteStoreOverrides = {}
): ClaimFlowServiceDetailsRouteStore {
  const routeStore: ClaimFlowServiceDetailsRouteStore = Object.create(
    ClaimFlowServiceDetailsRouteStore.prototype
  )

  setGetterValue(routeStore, 'serviceDetails', serviceDetails)
  setGetterValue(routeStore, 'detailsTabContractId', contractId)
  setGetterValue(routeStore, 'detailsTabProcedureCodes', procedureCodes)
  setGetterValue(
    routeStore,
    'contractStandardChargesLocation',
    getTruePayContractStandardChargesLocation({
      contractId,
      codes: procedureCodes
    })
  )

  return routeStore
}

describe('ClaimFlowServiceAmountsCard', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  it('renders the mapped service payment amounts when payment details are available', () => {
    const routeStore = createRouteStore({
      payment: {
        billed_amount: 185,
        allowed_amount: 150.5,
        paid_amount: 120,
        denied_amount: 65,
        potential_amount: 45.25
      }
    })

    render(<ClaimFlowServiceAmountsCard routeStore={routeStore} />, {
      wrapper
    })

    expect(screen.getByText('Amounts')).toBeInTheDocument()
    expect(screen.getByText('Billed Amount')).toBeInTheDocument()
    expect(screen.getByText('Allowed Amount')).toBeInTheDocument()
    expect(screen.getByText('Paid Amount')).toBeInTheDocument()
    expect(screen.getByText('Denied Amount')).toBeInTheDocument()
    expect(screen.getByText('Potential Revenue')).toBeInTheDocument()
    expect(screen.getByText('$185.00')).toBeInTheDocument()
    expect(screen.getByText('$150.50')).toBeInTheDocument()
    expect(screen.getByText('$120.00')).toBeInTheDocument()
    expect(screen.getByText('$65.00')).toBeInTheDocument()
    expect(screen.getByText('$45.25')).toBeInTheDocument()
  })

  it('renders fallback placeholders when service payment details are unavailable', () => {
    const routeStore = createRouteStore(null)

    render(<ClaimFlowServiceAmountsCard routeStore={routeStore} />, {
      wrapper
    })

    expect(screen.getByText('Billed Amount')).toBeInTheDocument()
    expect(screen.getByText('Allowed Amount')).toBeInTheDocument()
    expect(screen.getByText('Paid Amount')).toBeInTheDocument()
    expect(screen.getByText('Denied Amount')).toBeInTheDocument()
    expect(screen.getByText('Potential Revenue')).toBeInTheDocument()
    expect(screen.getAllByText('--')).toHaveLength(5)
  })

  it('shows no allowed amount link when the service has no associated contract', () => {
    const routeStore = createRouteStore(null)

    render(<ClaimFlowServiceAmountsCard routeStore={routeStore} />, {
      wrapper
    })

    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })

  it('links the allowed amount action to the contract standard charges page filtered by procedure code', () => {
    const routeStore = createRouteStore(
      {
        payment: {
          billed_amount: 185,
          allowed_amount: 150.5,
          paid_amount: 120,
          denied_amount: 65,
          potential_amount: 45.25
        }
      },
      { contractId: 'PPO-2025-MED', procedureCodes: ['99213'] }
    )

    render(<ClaimFlowServiceAmountsCard routeStore={routeStore} />, {
      wrapper
    })

    const allowedAmountLink = screen.getByRole('link', {
      name: 'View standard charges'
    })

    expect(allowedAmountLink).toHaveAttribute(
      'href',
      '/true-pay/contract-details/PPO-2025-MED/standard-charges?codes=%5B%2299213%22%5D'
    )
  })
})
