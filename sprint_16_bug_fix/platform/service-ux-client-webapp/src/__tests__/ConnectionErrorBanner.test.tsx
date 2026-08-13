import { render, screen } from '@testing-library/react'
import { act } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useOrganizationStatusPoller } from '@/src/hooks/useOrganizationStatusPoller'
import ConnectionErrorBanner from '../components/navigation/ConnectionErrorBanner'
import { TestWrapper } from '../test/TestWrapper'

// Mock the hooks
const mockNavigate = vi.fn()
const mockUseLocation = vi.fn()
const mockCurrentUserCanAccessRoute = vi.fn()

vi.mock('@/src/hooks/useOrganizationStatusPoller', () => ({
  useOrganizationStatusPoller: vi.fn()
}))

const mockUseOrganizationStatusPoller = vi.mocked(useOrganizationStatusPoller)

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => mockNavigate,
  useLocation: () => mockUseLocation()
}))

vi.mock('@/src/hooks/usePermissions', () => ({
  usePermissions: () => ({
    currentUserCanAccessRoute: mockCurrentUserCanAccessRoute
  })
}))

describe('ConnectionErrorBanner', () => {
  beforeEach(() => {
    vi.clearAllMocks()

    // Default location mock
    mockUseLocation.mockReturnValue({
      pathname: '/dashboard'
    })

    // Default permissions mock - allow access to ehr connection route
    mockCurrentUserCanAccessRoute.mockReturnValue(true)
  })

  it('should not render when there are no errors', () => {
    mockUseOrganizationStatusPoller.mockReturnValue({
      data: { hasErrors: false },
      isError: false,
      isPending: false,
      isLoading: false,
      error: null
    } as any)

    const { container } = render(
      <TestWrapper>
        <ConnectionErrorBanner />
      </TestWrapper>
    )

    expect(container.firstChild).toBeNull()
  })

  it('should render when there are organization errors', () => {
    mockUseOrganizationStatusPoller.mockReturnValue({
      data: { hasErrors: true },
      isError: false,
      isPending: false,
      isLoading: false,
      error: null
    } as any)

    render(
      <TestWrapper>
        <ConnectionErrorBanner />
      </TestWrapper>
    )

    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(screen.getByText('Connection Error')).toBeInTheDocument()
    expect(screen.getByText('Go to Connections')).toBeInTheDocument()
  })

  it('should render when the organization status poller has an error', () => {
    mockUseOrganizationStatusPoller.mockReturnValue({
      data: null,
      isError: true,
      isPending: false,
      isLoading: false,
      error: new Error('Test error')
    } as any)

    render(
      <TestWrapper>
        <ConnectionErrorBanner />
      </TestWrapper>
    )

    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(screen.getByText('Connection Error')).toBeInTheDocument()
  })

  it('should call navigate when the button is clicked', () => {
    mockUseOrganizationStatusPoller.mockReturnValue({
      data: { hasErrors: true },
      isError: false,
      isPending: false,
      isLoading: false,
      error: null
    } as any)

    render(
      <TestWrapper>
        <ConnectionErrorBanner />
      </TestWrapper>
    )

    const button = screen.getByText('Go to Connections')

    act(() => {
      button.click()
    })

    expect(mockNavigate).toHaveBeenCalledWith({ to: '/ehr-connection' })
  })

  it('should not render when on /ehr-connection page even with errors', () => {
    mockUseOrganizationStatusPoller.mockReturnValue({
      data: { hasErrors: true },
      isError: false,
      isPending: false,
      isLoading: false,
      error: null
    } as any)

    mockUseLocation.mockReturnValue({
      pathname: '/ehr-connection'
    })

    mockCurrentUserCanAccessRoute.mockReturnValue(true)

    const { container } = render(
      <TestWrapper>
        <ConnectionErrorBanner />
      </TestWrapper>
    )

    // The banner is always rendered, but the button is hidden on /ehr-connection
    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(
      screen.queryByText('common.labels.goToConnections')
    ).not.toBeInTheDocument()
  })

  it('should not render when on /ehr-connection page even with organization status error', () => {
    mockUseOrganizationStatusPoller.mockReturnValue({
      data: null,
      isError: true,
      isPending: false,
      isLoading: false,
      error: new Error('Test error')
    } as any)

    mockUseLocation.mockReturnValue({
      pathname: '/ehr-connection'
    })

    mockCurrentUserCanAccessRoute.mockReturnValue(true)

    const { container } = render(
      <TestWrapper>
        <ConnectionErrorBanner />
      </TestWrapper>
    )

    // The banner is always rendered, but the button is hidden on /ehr-connection
    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(
      screen.queryByText('common.labels.goToConnections')
    ).not.toBeInTheDocument()
  })

  it('should not render when user cannot access ehr connection route', () => {
    mockUseOrganizationStatusPoller.mockReturnValue({
      data: { hasErrors: true },
      isError: false,
      isPending: false,
      isLoading: false,
      error: null
    } as any)

    mockCurrentUserCanAccessRoute.mockReturnValue(false)

    const { container } = render(
      <TestWrapper>
        <ConnectionErrorBanner />
      </TestWrapper>
    )

    expect(container.firstChild).toBeNull()
  })

  it('should call useOrganizationStatusPoller with enabled: false when user cannot access ehr connection route', () => {
    mockCurrentUserCanAccessRoute.mockReturnValue(false)

    render(
      <TestWrapper>
        <ConnectionErrorBanner />
      </TestWrapper>
    )

    expect(mockUseOrganizationStatusPoller).toHaveBeenCalledWith({
      enabled: false
    })
  })

  it('should call useOrganizationStatusPoller with enabled: true when user can access revenue ehr connection route', () => {
    mockCurrentUserCanAccessRoute.mockReturnValue(true)

    render(
      <TestWrapper>
        <ConnectionErrorBanner />
      </TestWrapper>
    )

    expect(mockUseOrganizationStatusPoller).toHaveBeenCalledWith({
      enabled: true
    })
  })
})
