import { fireEvent, render, screen } from '@testing-library/react'
import { vi } from 'vitest'
import MagicLinkCodeExpired from '../components/routes/LoginRoute/MagicLinkCodeExpired'
import { TestWrapper } from '../test/TestWrapper'

describe('MagicLinkCodeExpired', () => {
  const mockOnBack = vi.fn()

  beforeEach(() => {
    mockOnBack.mockClear()
    // Clear URL parameters before each test
    window.history.pushState({}, '', '/')
  })

  it('renders expired code view correctly', () => {
    render(
      <TestWrapper>
        <MagicLinkCodeExpired onBack={mockOnBack} />
      </TestWrapper>
    )

    // Use the actual translated strings from routes.login.form.magicLinkEmail.codeExpired
    expect(
      screen.getByRole('heading', { name: 'Code Expired' })
    ).toBeInTheDocument()
    expect(
      screen.getByText(/The login code you attempted to use has expired\./)
    ).toBeInTheDocument()
    expect(
      screen.getByText(/Please request a new code to continue\./)
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Back to Login' })
    ).toBeInTheDocument()
  })

  it('renders the alert circle icon', () => {
    const { container } = render(
      <TestWrapper>
        <MagicLinkCodeExpired onBack={mockOnBack} />
      </TestWrapper>
    )

    const alertIcon = container.querySelector('.lucide-circle-alert')
    expect(alertIcon).toBeInTheDocument()
    expect(alertIcon).toHaveAttribute('width', '40')
    expect(alertIcon).toHaveAttribute('height', '40')
  })

  it('calls onBack when back button is clicked', () => {
    render(
      <TestWrapper>
        <MagicLinkCodeExpired onBack={mockOnBack} />
      </TestWrapper>
    )

    const backButton = screen.getByRole('button', {
      name: 'Back to Login'
    })
    fireEvent.click(backButton)

    expect(mockOnBack).toHaveBeenCalledTimes(1)
  })

  it('applies correct styling to button', () => {
    render(
      <TestWrapper>
        <MagicLinkCodeExpired onBack={mockOnBack} />
      </TestWrapper>
    )

    const button = screen.getByRole('button')
    expect(button).toHaveAttribute('data-variant', 'outline')
  })

  describe('expiredType handling', () => {
    it('defaults to "code" type when no error parameter is present', () => {
      render(
        <TestWrapper>
          <MagicLinkCodeExpired onBack={mockOnBack} />
        </TestWrapper>
      )

      expect(
        screen.getByRole('heading', { name: 'Code Expired' })
      ).toBeInTheDocument()
      expect(
        screen.getByText(/The login code you attempted to use has expired\./)
      ).toBeInTheDocument()
      expect(
        screen.getByText(/Please request a new code to continue\./)
      ).toBeInTheDocument()
    })

    it('shows "code" type when error parameter is email_expired_code', () => {
      window.history.pushState({}, '', '?error=email_expired_code')
      render(
        <TestWrapper>
          <MagicLinkCodeExpired onBack={mockOnBack} />
        </TestWrapper>
      )

      expect(
        screen.getByRole('heading', { name: 'Code Expired' })
      ).toBeInTheDocument()
      expect(
        screen.getByText(/The login code you attempted to use has expired\./)
      ).toBeInTheDocument()
      expect(
        screen.getByText(/Please request a new code to continue\./)
      ).toBeInTheDocument()
    })

    it('shows "link" type when error parameter is email_invalid_token', () => {
      window.history.pushState({}, '', '?error=email_invalid_token')
      render(
        <TestWrapper>
          <MagicLinkCodeExpired onBack={mockOnBack} />
        </TestWrapper>
      )

      expect(
        screen.getByRole('heading', { name: 'Link Expired' })
      ).toBeInTheDocument()
      expect(
        screen.getByText(/The login link you attempted to use has expired\./)
      ).toBeInTheDocument()
      expect(
        screen.getByText(/Please request a new link to continue\./)
      ).toBeInTheDocument()
    })
  })
})
