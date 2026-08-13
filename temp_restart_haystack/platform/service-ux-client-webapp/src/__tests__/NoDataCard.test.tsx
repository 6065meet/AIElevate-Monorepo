import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { NoDataCard } from '../components/ui/NoDataCard'
import { TestWrapper } from '../test/TestWrapper'

describe('NoDataCard', () => {
  it('should render the no data card with correct content', () => {
    render(
      <TestWrapper>
        <NoDataCard />
      </TestWrapper>
    )

    // Check that the card is rendered
    expect(screen.getByTestId('no-data-card')).toBeInTheDocument()

    // Check that the title is displayed
    expect(screen.getByTestId('no-data-card-title')).toBeInTheDocument()
    expect(screen.getByText('No data to display')).toBeInTheDocument()

    // Check that the message is displayed
    expect(screen.getByTestId('no-data-card-message')).toBeInTheDocument()
    expect(
      screen.getByText(
        'There is currently no data to display for the selected organizations and date range.'
      )
    ).toBeInTheDocument()

    // Check that the icon is displayed
    expect(screen.getByTestId('no-data-card-icon')).toBeInTheDocument()

    // Check the role attribute
    expect(screen.getByRole('status')).toBeInTheDocument()
  })

  it('should pass through additional props', () => {
    render(
      <TestWrapper>
        <NoDataCard className="custom-class" data-custom="test" />
      </TestWrapper>
    )

    const card = screen.getByTestId('no-data-card')
    expect(card).toHaveAttribute('data-custom', 'test')
    expect(card).toHaveClass('w-full')
    expect(card).toHaveClass('h-full')
    expect(card).toHaveClass('items-center')
    expect(card).toHaveClass('justify-center')
    expect(card).toHaveClass('custom-class')
  })
})
