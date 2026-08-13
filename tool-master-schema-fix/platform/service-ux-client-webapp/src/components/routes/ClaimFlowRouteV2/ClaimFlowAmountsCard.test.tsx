import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { DescriptionListSelectors } from '@/service-design-system/selectors/components/DescriptionList'
import { createTestContext } from '@/src/test/createTestContext'
import { wrapper } from '@/src/test/TestWrapper'
import { ClaimFlowAmountsCard } from './ClaimFlowAmountsCard'

function getDefinitionItem(label: string): HTMLElement {
  const item = screen
    .getByText(label)
    .closest<HTMLElement>(
      `[data-testid="${DescriptionListSelectors.item.container}"]`
    )

  if (!item) {
    throw new Error(`No definition item container found for "${label}"`)
  }

  return item
}

function getDefinitionDetails(label: string): HTMLElement {
  const item = getDefinitionItem(label)
  const details = item.querySelector<HTMLElement>(
    `[data-testid="${DescriptionListSelectors.item.details}"]`
  )

  if (!details) {
    throw new Error(`No definition details found for "${label}"`)
  }

  return details
}

describe('ClaimFlowAmountsCard', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  it('orders standard amounts before extra entries and applies standard defaults', () => {
    render(
      <ClaimFlowAmountsCard
        heading="Amounts"
        data={{
          customAdjustment: {
            label: 'Custom Adjustment',
            value: 50
          },
          potentialRevenue: {
            label: 'Potential Revenue',
            value: 25
          },
          billedAmount: {
            label: 'Billed Amount',
            value: 200
          },
          deniedAmount: {
            label: 'Denied Amount',
            value: 75
          }
        }}
      />,
      { wrapper }
    )

    expect(screen.getByText('Amounts')).toBeInTheDocument()
    expect(
      screen
        .getAllByTestId(DescriptionListSelectors.item.term)
        .map(term => term.textContent)
    ).toEqual([
      'Billed Amount',
      'Denied Amount',
      'Potential Revenue',
      'Custom Adjustment'
    ])

    const deniedDetails = getDefinitionDetails('Denied Amount')

    expect(deniedDetails).toHaveTextContent('$75.00')
    expect(deniedDetails.className).toContain('text-[var(--tokens-error-text)]')

    const potentialItem = getDefinitionItem('Potential Revenue')
    const potentialDetails = getDefinitionDetails('Potential Revenue')

    expect(potentialItem.className).toContain('border-l')
    expect(potentialDetails).toHaveTextContent('$25.00')
    expect(screen.getByText('$25.00').className).toContain(
      'text-[var(--tokens-success-text)]'
    )
    expect(
      potentialDetails.querySelector('svg.lucide-trending-up')
    ).not.toBeNull()

    expect(screen.getByText('$200.00')).toBeInTheDocument()
    expect(screen.getByText('$50.00')).toBeInTheDocument()
  })
})
