import { Buttons } from './components'
import { AuthenticationPage } from './pages/AuthenticationPage'
import { BreadcrumbPage } from './pages/BreadcrumbPage'
import { ClaimsPage } from './pages/ClaimsPage'
import { DashboardPage } from './pages/DashboardPage'
import { EhrConnectionPage } from './pages/EhrConnectionPage'
import { LoginPage } from './pages/LoginPage'
import { LoginWithEmailPage } from './pages/LoginWithEmailPage'
import { OverviewCardPage } from './pages/OverviewCardPage'
import { UserManagementPage } from './pages/UserManagementPage'

/**
 * Test Selectors Namespace
 *
 * Organized structure for DOM selectors used across webapp and Cypress tests.
 *
 * Structure:
 * - Pages: Top-level page selectors
 *   - Sections/Areas: Major sections within a page
 *     - Components: Individual UI components and elements
 * - Components: Reusable component selectors across pages
 *
 * @example
 * ```typescript
 * import { TestSelectors } from '@ailevate/common-resources';
 *
 * /// Access login page selectors
 * cy.get(TestSelectors.pages.Login.buttons.microsoftLogin).click();
 * cy.get(TestSelectors.pages.Login.inputs.email).type('user@example.com');
 *
 * /// Access dashboard page selectors
 * cy.get(TestSelectors.pages.Dashboard.navigation.dashboardLink).click();
 * cy.get(TestSelectors.pages.Dashboard.filters.dateSelectorDropdown).click();
 *
 * /// Access component selectors
 * cy.get(TestSelectors.components.Buttons.submit).click();
 * ```
 */
export namespace TestSelectors {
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
