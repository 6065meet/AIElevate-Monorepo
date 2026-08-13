import type { FallbackProps } from 'react-error-boundary'
import { ErrorPage, isConnectionLostError } from '@/src/components/ui/ErrorPage'
import PageNotFound from '@/src/components/ui/PageNotFound'
import ServerErrorPage from '@/src/components/ui/ServerErrorPage'
import { getNotFoundPageOptions } from '@/src/errors/EmbeddedNotFoundError'
import { isLazyRouteLoadError } from '@/src/libs/helpers/isLazyRouteLoadError'
import { isNotFoundError } from '@/src/libs/helpers/isNotFoundError'

/**
 * Custom error fallback component that determines which error page to show
 * based on the error type.
 *
 * - Lazy route load errors (redeployment issues) → ServerErrorPage
 * - Connection lost errors (503) → ConnectionLostError (via ServerErrorPage)
 * - All other errors → ErrorPage
 */
export function AppErrorFallback({ error, resetErrorBoundary }: FallbackProps) {
  // Check if this is a lazy route loading error (typically from redeployments)
  if (isLazyRouteLoadError(error)) {
    console.error(
      'Lazy route loading failed - likely due to application redeployment',
      error
    )
    // Use ServerErrorPage which shows the full-page error with reload button
    // This replaces the entire layout including sidebar
    return (
      <ServerErrorPage error={error} resetErrorBoundary={resetErrorBoundary} />
    )
  }

  // Route-level not-found errors should use the standard 404 page
  if (isNotFoundError(error)) {
    const pageOptions = getNotFoundPageOptions(error)

    return (
      <PageNotFound
        embedded
        title={pageOptions?.title}
        subtitle={pageOptions?.description}
        buttonText={pageOptions?.buttonText}
        buttonBehavior={pageOptions?.buttonBehavior}
        documentTitle={pageOptions?.documentTitle}
        resetErrorBoundary={resetErrorBoundary}
      />
    )
  }

  // Check if this is a connection lost error (503 Service Unavailable)
  if (isConnectionLostError(error)) {
    console.error('Connection lost - showing ServerErrorPage', error)
    return (
      <ServerErrorPage error={error} resetErrorBoundary={resetErrorBoundary} />
    )
  }

  // For all other errors, use the standard ErrorPage
  // This only replaces the route content, keeping the layout intact
  return <ErrorPage error={error} resetErrorBoundary={resetErrorBoundary} />
}
