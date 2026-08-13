import { fireEvent, render, screen } from '@testing-library/react'
import { vi } from 'vitest'
import MagicLinkCheckEmail from '../components/routes/LoginRoute/MagicLinkCheckEmail'
import { TestWrapper } from '../test/TestWrapper'

describe('MagicLinkCheckEmail', () => {
  const mockOnBack = vi.fn()
  const mockOnLoadingChange = vi.fn()
  const mockOnExpiredToken = vi.fn()
  const testEmail = 'test@example.com'

  beforeEach(() => {
    mockOnBack.mockClear()
    // Clean up URL params between tests
    window.history.pushState({}, '', '/')
  })

  it('renders email check view correctly', () => {
    render(
      <TestWrapper>
        <MagicLinkCheckEmail onBack={mockOnBack} email={testEmail} />
      </TestWrapper>
    )

    // Check if main components are rendered
    expect(screen.getByText('Check your Email')).toBeInTheDocument()
    expect(
      screen.getByText("We've emailed a temporary login link to:")
    ).toBeInTheDocument()
    expect(screen.getByText(testEmail)).toBeInTheDocument()
    expect(
      screen.getByText(
        'Click the link in your email to sign in to your account.'
      )
    ).toBeInTheDocument()
  })

  it('renders the mail icon', () => {
    const { container } = render(
      <TestWrapper>
        <MagicLinkCheckEmail onBack={mockOnBack} email={testEmail} />
      </TestWrapper>
    )

    // Find the mail icon using its class name
    const mailIcon = container.querySelector('.lucide-mail')
    expect(mailIcon).toBeInTheDocument()
    expect(mailIcon).toHaveAttribute('width', '40')
    expect(mailIcon).toHaveAttribute('height', '40')
    expect(mailIcon?.parentElement).toHaveClass('flex justify-center')
  })

  it('renders action buttons', () => {
    render(
      <TestWrapper>
        <MagicLinkCheckEmail onBack={mockOnBack} email={testEmail} />
      </TestWrapper>
    )

    expect(screen.getByText('Enter code manually instead')).toBeInTheDocument()
    expect(screen.getByText('Back to Login')).toBeInTheDocument()
  })

  it('calls onBack when back button is clicked', () => {
    render(
      <TestWrapper>
        <MagicLinkCheckEmail onBack={mockOnBack} email={testEmail} />
      </TestWrapper>
    )

    const backButton = screen.getByText('Back to Login')
    fireEvent.click(backButton)

    expect(mockOnBack).toHaveBeenCalledTimes(1)
  })

  it('applies correct styling to buttons', () => {
    render(
      <TestWrapper>
        <MagicLinkCheckEmail onBack={mockOnBack} email={testEmail} />
      </TestWrapper>
    )

    const buttons = screen.getAllByRole('button')
    buttons.forEach(button => {
      expect(button).toHaveAttribute('data-variant', 'ghost')
    })
  })

  describe('middleware error handling', () => {
    it('shows code input form when URL has email_invalid_code error', () => {
      // Set up URL with error parameter
      window.history.pushState({}, '', '?error=email_invalid_code')

      render(
        <TestWrapper>
          <MagicLinkCheckEmail
            onBack={mockOnBack}
            email={testEmail}
            onLoadingChange={mockOnLoadingChange}
            onExpiredToken={mockOnExpiredToken}
          />
        </TestWrapper>
      )

      // Code input form should be visible instead of email check view
      expect(
        screen.queryByText("We've emailed a temporary login link to:")
      ).not.toBeInTheDocument()
      expect(
        screen.getByText("We've emailed a temporary code to:")
      ).toBeInTheDocument()
    })

    it('shows normal email check view when no error parameter exists', () => {
      render(
        <TestWrapper>
          <MagicLinkCheckEmail
            onBack={mockOnBack}
            email={testEmail}
            onLoadingChange={mockOnLoadingChange}
            onExpiredToken={mockOnExpiredToken}
          />
        </TestWrapper>
      )

      // Should show email check view
      expect(
        screen.getByText("We've emailed a temporary login link to:")
      ).toBeInTheDocument()
      expect(
        screen.queryByTestId('magic-link-code-input-form')
      ).not.toBeInTheDocument()
    })

    it('shows normal email check view for different error parameters', () => {
      window.history.pushState({}, '', '?error=some_other_error')

      render(
        <TestWrapper>
          <MagicLinkCheckEmail
            onBack={mockOnBack}
            email={testEmail}
            onLoadingChange={mockOnLoadingChange}
            onExpiredToken={mockOnExpiredToken}
          />
        </TestWrapper>
      )

      // Should show email check view
      expect(
        screen.getByText("We've emailed a temporary login link to:")
      ).toBeInTheDocument()
      expect(
        screen.queryByTestId('magic-link-code-input-form')
      ).not.toBeInTheDocument()
    })
  })
})
