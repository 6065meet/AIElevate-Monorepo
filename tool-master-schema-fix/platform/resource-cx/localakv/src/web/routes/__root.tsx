import { createRootRoute, Link, Outlet } from '@tanstack/react-router'
import { ToastContainer } from '@/web/components/ToastContainer'

/**
 * Root application layout rendered for all routes.
 */
function RootLayout() {
  return (
    <main className="layout" data-attr-name="RootLayout">
      <header className="header">
        <div>
          <h1>LocalAKV</h1>
          <p className="muted">
            Local secret management for integration testing
          </p>
        </div>
        <nav className="nav">
          <Link to="/" className="link">
            Secrets
          </Link>
          <span className="nav-separator"></span>
          <Link to="/secret/new" className="link">
            New Secret
          </Link>
        </nav>
      </header>
      <Outlet />
      <ToastContainer />
    </main>
  )
}

/**
 * Root TanStack route configuration.
 */
export const rootRoute = createRootRoute({
  component: RootLayout
})
