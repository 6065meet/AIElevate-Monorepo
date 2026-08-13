import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { ClaimFlowServiceDetailsRouteStore } from '@/src/stores/ClaimFlowServiceDetailsRouteStore'
import { wrapper } from '@/src/test/TestWrapper'
import { ClaimFlowServiceDocumentsNeededCard } from './ClaimFlowServiceDocumentsNeededCard'

function createRouteStore(
  documentationNeededItems: string[]
): ClaimFlowServiceDetailsRouteStore {
  // Kept cast: the card only reads `documentationNeededItems`; building a real
  // store would drag in the whole RootStore graph for no behavioral gain.
  return {
    documentationNeededItems: documentationNeededItems.map((label, index) => ({
      id: `documentation-needed-${index}`,
      label
    }))
  } as unknown as ClaimFlowServiceDetailsRouteStore
}

describe('ClaimFlowServiceDocumentsNeededCard', () => {
  it('renders all document labels as a neutral bullet list with no interactive elements', () => {
    const routeStore = createRouteStore([
      'Progress note - 02/15/2026',
      'Visit summary - 02/15/2026',
      'Diagnosis clarification letter'
    ])

    render(<ClaimFlowServiceDocumentsNeededCard routeStore={routeStore} />, {
      wrapper
    })

    expect(screen.getByText('Documents Needed')).toBeInTheDocument()
    expect(screen.getByText('Progress note - 02/15/2026')).toBeInTheDocument()
    expect(screen.getByText('Visit summary - 02/15/2026')).toBeInTheDocument()
    expect(
      screen.getByText('Diagnosis clarification letter')
    ).toBeInTheDocument()

    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })

  it('shows an empty state when no documents are available', () => {
    const routeStore = createRouteStore([])

    render(<ClaimFlowServiceDocumentsNeededCard routeStore={routeStore} />, {
      wrapper
    })

    expect(screen.getByText('Documents Needed')).toBeInTheDocument()
    expect(
      screen.getByText(
        'No additional documentation is needed for this service line.'
      )
    ).toBeInTheDocument()
  })
})
