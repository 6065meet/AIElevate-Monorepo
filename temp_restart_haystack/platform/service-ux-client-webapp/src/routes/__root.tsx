import { createRootRouteWithContext } from '@tanstack/react-router'
import { ErrorBoundary } from 'react-error-boundary'
import { AriaTanstackRouteProvider } from '../components/common/AriaTanstackRouteProvider'
import RootLayout from '../components/layout/RootLayout'
import ServerErrorPage from '../components/ui/ServerErrorPage'
import type { RouterContext } from '../types/router'

export const Route = createRootRouteWithContext<RouterContext>()({
  component: () => (
    <AriaTanstackRouteProvider>
      <ErrorBoundary
        fallbackRender={({ error, resetErrorBoundary }) => <ServerErrorPage />}
      >
        <RootLayout />
      </ErrorBoundary>
    </AriaTanstackRouteProvider>
  )
})
