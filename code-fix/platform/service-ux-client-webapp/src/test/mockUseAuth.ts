import { useRouterState } from '@tanstack/react-router'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { USER_ROLES } from '@/src/constants/UserRoles'
import { requiresAuth } from '../libs/helpers/requiresAuth'

export const mockUseAuthMethods = {
  login: vi.fn((id: string) => {
    mockUseAuthMethods.user = {
      name: 'Test User',
      email: 'test@test.com',
      roles: [USER_ROLES.ADMIN],
      active: true
    }
    mockUseAuthMethods.isAuthenticated = true
  }),
  logout: vi.fn(() => {
    mockUseAuthMethods.user = null
    mockUseAuthMethods.isAuthenticated = false
  }),
  user: null as UserDomain.UserAccount | null,
  isLoading: false,
  isAuthenticated: false
}
export const mockUseAuth = vi.fn(
  (mustBeLoggedIn: boolean | undefined = undefined) => {
    const router = useRouterState()
    const reallyMustBeLoggedIn =
      typeof mustBeLoggedIn === 'undefined'
        ? requiresAuth(router.location.pathname)
        : mustBeLoggedIn
    if (reallyMustBeLoggedIn && !mockUseAuthMethods.user) {
      mockUseAuthMethods.login('1')
    }
    return mockUseAuthMethods
  }
)
vi.mock('@/src/hooks/useAuth', () => ({
  useAuth: mockUseAuth
}))
