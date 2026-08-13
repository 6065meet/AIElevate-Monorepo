import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { ClaimFlowServiceAppealComparisonCardSelectors } from '@/library-common-resources/testing/selectors/webapp'
import {
  CardSelectors,
  TableSelectors
} from '@/service-design-system/selectors/components'
import type {
  ClaimFlowServiceAppealComparisonRow,
  ClaimFlowServiceDetailsRouteStore
} from '@/src/stores/ClaimFlowServiceDetailsRouteStore'
import { createTestContext } from '@/src/test/createTestContext'
import { wrapper } from '@/src/test/TestWrapper'
import { ClaimFlowServiceAppealComparisonCard } from './ClaimFlowServiceAppealComparisonCard'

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

function createRouteStore(overrides: {
  appealComparisonRows: ClaimFlowServiceAppealComparisonRow[]
}): ClaimFlowServiceDetailsRouteStore {
  // Kept cast: the card only reads the getters stubbed below via
  // setGetterValue; a real store would require the full RootStore graph.
  const routeStore = {} as ClaimFlowServiceDetailsRouteStore

  setGetterValue(
    routeStore,
    'appealComparisonRows',
    overrides.appealComparisonRows
  )

  return routeStore
}

describe('ClaimFlowServiceAppealComparisonCard', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  it('renders the appeal comparison table structure and tinted recommendation cells', () => {
    const routeStore = createRouteStore({
      appealComparisonRows: [
        {
          id: 'SVC-001-procedure',
          category: 'procedure',
          thisClaimValues: [],
          recommendationValues: [
            {
              id: 'proc-rec-1',
              primary: 'Progress note',
              secondary: null
            },
            {
              id: 'proc-rec-2',
              primary: 'Diagnosis clarification',
              secondary: null
            }
          ],
          recommendationTone: 'positive'
        },
        {
          id: 'SVC-001-diagnosis',
          category: 'diagnosis',
          thisClaimValues: [
            {
              id: 'diag-claim',
              primary: '99214',
              secondary:
                'Office visit, established patient, moderate complexity'
            }
          ],
          recommendationValues: [
            {
              id: 'diag-rec',
              primary: '99215',
              secondary: null
            }
          ],
          recommendationTone: 'positive'
        }
      ]
    })

    render(<ClaimFlowServiceAppealComparisonCard routeStore={routeStore} />, {
      wrapper
    })

    expect(screen.getByTestId(CardSelectors.container)).toHaveAttribute(
      'data-testid-key',
      ClaimFlowServiceAppealComparisonCardSelectors.containerKey
    )
    expect(screen.getByText('Appeal Comparison')).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'Category' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'This Claim' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'Recommendation' })
    ).toBeInTheDocument()
    expect(screen.getByText('Procedure')).toBeInTheDocument()
    expect(screen.getByText('Diagnosis')).toBeInTheDocument()
    expect(screen.getByText('Not available')).toBeInTheDocument()
    expect(screen.getByText('Progress note')).toBeInTheDocument()
    expect(screen.getByText('Diagnosis clarification')).toBeInTheDocument()
    expect(screen.getByText('99214')).toBeInTheDocument()
    expect(screen.getByText('99215')).toBeInTheDocument()

    const tonedRecommendationCell = screen
      .getByText('Diagnosis clarification')
      .closest(`[data-testid="${TableSelectors.cell}"]`)

    expect(tonedRecommendationCell).not.toHaveAttribute('data-theme')
    expect(tonedRecommendationCell).toHaveClass(
      'bg-[var(--tokens-success-extra-light)]'
    )
  })

  it('renders an empty state when no comparison rows are available', () => {
    const routeStore = createRouteStore({
      appealComparisonRows: []
    })

    render(<ClaimFlowServiceAppealComparisonCard routeStore={routeStore} />, {
      wrapper
    })

    expect(
      screen.getByText(
        'No appeal comparison data is available for this service line.'
      )
    ).toBeInTheDocument()
  })
})
