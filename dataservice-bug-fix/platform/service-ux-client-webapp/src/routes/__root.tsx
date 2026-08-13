import { createRootRoute } from '@tanstack/react-router'
import { ErrorBoundary } from 'react-error-boundary'
import { AriaTanstackRouteProvider } from '../components/common/AriaTanstackRouteProvider'
import RootLayout from '../components/layout/RootLayout'
import ServerErrorPage from '../components/ui/ServerErrorPage'

export const Route = createRootRoute({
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
