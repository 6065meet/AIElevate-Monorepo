import { createHashRouter, Navigate } from 'react-router-dom'
import { z } from 'zod'
import { App } from '@/src-onboarding/App'
import { AuthGuard } from '@/src-onboarding/components/atoms/AuthGuard'
import { AuthPage } from '@/src-onboarding/components/pages/auth/AuthPage'
import { DatastoreCredentialsPage } from '@/src-onboarding/components/pages/datastore-credentials/DatastoreCredentialsPage'
import { DatastoreInitializationPage } from '@/src-onboarding/components/pages/datastore-initialization/DatastoreInitializationPage'
import { LoginReturnPage } from '@/src-onboarding/components/pages/login-return/LoginReturnPage'

const routes = z.enum([
  '/',
  '/login',
  '/configure-elastic-search',
  '/initialization',
  '/login/return'
])

export type OnboardingRoute = z.infer<typeof routes>

/**
 * Identity function to ensure type-safe route references across the app.
 */
export function getRoute(route: OnboardingRoute): string {
  return route
}

/**
 * Returns the router path for a given route.
 */
export function getRouterRoute(route: OnboardingRoute): string {
  return route.slice(1) // Remove leading slash for router paths
}

/**
 * Main onboarding router configuration.
 */
export const router = createHashRouter([
  {
    path: getRouterRoute('/'),
    element: <App />,
    children: [
      {
        index: true,
        path: getRouterRoute('/login'),
        element: <AuthPage />
      },
      {
        path: getRouterRoute('/configure-elastic-search'),
        element: (
          <AuthGuard>
            <DatastoreCredentialsPage />
          </AuthGuard>
        )
      },
      {
        path: getRouterRoute('/initialization'),
        element: (
          <AuthGuard>
            <DatastoreInitializationPage />
          </AuthGuard>
        )
      },
      {
        path: getRouterRoute('/login/return'),
        element: <LoginReturnPage />
      },
      {
        path: '*',
        element: <Navigate to={getRoute('/login')} replace />
      }
    ]
  }
])
