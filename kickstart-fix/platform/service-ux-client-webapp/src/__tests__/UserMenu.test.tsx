import { render, screen } from '@testing-library/react'
import '@testing-library/jest-dom'
import { vi } from 'vitest'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import UserMenu from '../components/navigation/UserMenu'
import { TestWrapper } from '../test/TestWrapper'

const mockLogout = vi.fn()

// Mock the hooks
vi.mock('@/src/hooks/useAuth', () => ({
  useAuth: () => ({
    logout: mockLogout
  })
}))

describe('UserMenu', () => {
  const mockUser: UserDomain.UserAccount = {
    name: 'John Doe',
    email: 'john@example.com',
    roles: ['role_admin'],
    active: true
  }

  beforeEach(() => {
    // Clear mock calls before each test
    mockLogout.mockClear()
  })

  it('renders nothing when user is null', () => {
    const { container } = render(
      <TestWrapper>
        <UserMenu user={null} />
      </TestWrapper>
    )
    expect(container).toBeEmptyDOMElement()
  })

  it('renders nothing when user is undefined', () => {
    const { container } = render(
      <TestWrapper>
        <UserMenu user={undefined} />
      </TestWrapper>
    )
    expect(container).toBeEmptyDOMElement()
  })

  it('renders first two characters of user email', () => {
    render(
      <TestWrapper>
        <UserMenu user={mockUser} />
      </TestWrapper>
    )
    expect(screen.getByText('JO')).toBeInTheDocument()
  })
})
