import { Buttons } from './components'
import { LoginPage } from './pages'
import { AuthenticationPage } from './pages/AuthenticationPage'
import { BreadcrumbPage } from './pages/BreadcrumbPage'
import { ClaimsPage } from './pages/ClaimsPage'
import { DashboardPage } from './pages/DashboardPage'
import { EhrConnectionPage } from './pages/EhrConnectionPage'
import { LoginWithEmailPage } from './pages/LoginWithEmailPage'
import { OverviewCardPage } from './pages/OverviewCardPage'
import { UserManagementPage } from './pages/UserManagementPage'

/**
 * Legacy Test Selectors Namespace.
 * @deprecated Use TestSelectors instead.
 */
export namespace LegacyTestSelectors {
  export const pages = {
    Login: LoginPage,
    LoginWithEmail: LoginWithEmailPage,
    Authentication: AuthenticationPage,
    Breadcrumb: BreadcrumbPage,
    Claims: ClaimsPage,
    Dashboard: DashboardPage,
    EhrConnection: EhrConnectionPage,
    OverviewCard: OverviewCardPage,
    UserManagement: UserManagementPage
  }

  export const components = {
    Buttons
  }
}
