import { render, screen } from '@testing-library/react'
import { useStores } from '@/src/hooks/useStores'
import { TestWrapper } from '@/src/test/TestWrapper'

// Simple test component that uses the store context
function TestComponent() {
  const { rootStore } = useStores()

  return (
    <div>
      <h1>Test Component</h1>
      <p data-testid="store-status">
        {rootStore ? 'Store available' : 'No store'}
      </p>
    </div>
  )
}

describe('TestWrapper', () => {
  it('provides store context to child components', () => {
    render(
      <TestWrapper>
        <TestComponent />
      </TestWrapper>
    )

    expect(screen.getByText('Test Component')).toBeInTheDocument()
    expect(screen.getByTestId('store-status')).toHaveTextContent(
      'Store available'
    )
  })

  it('renders children correctly', () => {
    render(
      <TestWrapper>
        <div data-testid="test-child">Child content</div>
      </TestWrapper>
    )

    expect(screen.getByTestId('test-child')).toBeInTheDocument()
    expect(screen.getByText('Child content')).toBeInTheDocument()
  })
})
