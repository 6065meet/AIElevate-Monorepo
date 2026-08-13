import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ClaimFlowClaimDetailsRouteStore } from '@/src/stores/ClaimFlowClaimDetailsRouteStore'
import { wrapper } from '@/src/test/TestWrapper'
import { getTruePayContractStandardChargesLocation } from '@/src/utils/truePayNavigation'
import { ClaimFlowClaimDetailsDetailsTabCards } from './ClaimFlowClaimDetailsDetailsTabCards'

interface RouteStoreOverrides {
  contractId?: string | null
  contractName?: string | null
  procedureCodes?: string[]
}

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

function createRouteStore({
  contractId = 'PPO-2025-MED',
  contractName = null,
  procedureCodes = ['99213', '99214']
}: RouteStoreOverrides = {}): ClaimFlowClaimDetailsRouteStore {
  const routeStore: ClaimFlowClaimDetailsRouteStore = Object.create(
    ClaimFlowClaimDetailsRouteStore.prototype
  )

  setGetterValue(routeStore, 'claim', {
    billedAmount: 325,
    allowedAmount: 281,
    paidAmount: 190,
    deniedAmount: 91,
    potentialAmount: 34,
    patientName: 'Alex Doe',
    patientId: 'PAT-001',
    providerNpi: '1234567890',
    payer: 'Aetna'
  })
  setGetterValue(routeStore, 'claimSummary', null)
  setGetterValue(routeStore, 'detailsTabDateOfService', '01/20/2024')
  setGetterValue(routeStore, 'detailsTabContractId', contractId)
  setGetterValue(routeStore, 'detailsTabContractName', contractName)
  setGetterValue(routeStore, 'detailsTabProcedureCodes', procedureCodes)
  setGetterValue(
    routeStore,
    'contractStandardChargesLocation',
    getTruePayContractStandardChargesLocation({
      contractId,
      codes: procedureCodes
    })
  )
  setGetterValue(routeStore, 'detailsTabDenialCodeItems', [])
  setGetterValue(routeStore, 'contractNameLoader', {
    isLoading: false,
    isError: false,
    error: null
  })

  return routeStore
}

describe('ClaimFlowClaimDetailsDetailsTabCards', () => {
  it('renders the contract link to the contract standard charges route, filtered by procedure codes, when contract id exists', () => {
    render(
      <ClaimFlowClaimDetailsDetailsTabCards routeStore={createRouteStore()} />,
      { wrapper }
    )

    // Falls back to contractId as label when contractName is not yet loaded
    const contractLink = screen.getByRole('link', { name: /PPO-2025-MED/ })

    expect(screen.getByText('Contract')).toBeInTheDocument()
    expect(contractLink).toHaveAttribute(
      'href',
      '/true-pay/contract-details/PPO-2025-MED/standard-charges?codes=%5B%2299213%22%2C%2299214%22%5D'
    )
  })

  it('prefers the contract name label over the contract id when both are available', () => {
    render(
      <ClaimFlowClaimDetailsDetailsTabCards
        routeStore={createRouteStore({
          contractId: 'PPO-2025-MED',
          contractName: 'PPO Medical Plan 2025'
        })}
      />,
      { wrapper }
    )

    const contractLink = screen.getByRole('link', {
      name: /PPO Medical Plan 2025/
    })

    expect(contractLink).toHaveAttribute(
      'href',
      '/true-pay/contract-details/PPO-2025-MED/standard-charges?codes=%5B%2299213%22%2C%2299214%22%5D'
    )
  })

  it('links the contract and allowed amount actions to the same contract standard charges page', () => {
    render(
      <ClaimFlowClaimDetailsDetailsTabCards routeStore={createRouteStore()} />,
      { wrapper }
    )

    const contractLink = screen.getByRole('link', { name: /PPO-2025-MED/ })
    const allowedAmountLink = screen.getByRole('link', {
      name: 'View standard charges'
    })

    expect(contractLink).toHaveAttribute(
      'href',
      allowedAmountLink.getAttribute('href')
    )
  })

  it('shows no contract link or allowed amount link when the contract id is unavailable', () => {
    render(
      <ClaimFlowClaimDetailsDetailsTabCards
        routeStore={createRouteStore({ contractId: null })}
      />,
      { wrapper }
    )

    // No contractStandardChargesHref → contractValue renders a plain DisplayValue with no link.
    // No contractId → ClaimFlowAllowedAmountLink renders nothing, so no links at all.
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
    expect(
      screen.getByText('No related contract available')
    ).toBeInTheDocument()
  })

  it('links the allowed amount action to the contract standard charges page filtered by procedure codes', () => {
    render(
      <ClaimFlowClaimDetailsDetailsTabCards routeStore={createRouteStore()} />,
      { wrapper }
    )

    const allowedAmountLink = screen.getByRole('link', {
      name: 'View standard charges'
    })

    expect(allowedAmountLink).toHaveAttribute(
      'href',
      '/true-pay/contract-details/PPO-2025-MED/standard-charges?codes=%5B%2299213%22%2C%2299214%22%5D'
    )
  })

  it('links the allowed amount action without a codes filter when there are no procedure codes', () => {
    render(
      <ClaimFlowClaimDetailsDetailsTabCards
        routeStore={createRouteStore({ procedureCodes: [] })}
      />,
      { wrapper }
    )

    const allowedAmountLink = screen.getByRole('link', {
      name: 'View standard charges'
    })

    expect(allowedAmountLink).toHaveAttribute(
      'href',
      '/true-pay/contract-details/PPO-2025-MED/standard-charges'
    )
  })
})
