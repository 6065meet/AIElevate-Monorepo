import {
  createRootRouteWithContext,
  retainSearchParams
} from '@tanstack/react-router'
import { ErrorBoundary } from 'react-error-boundary'
import {
  ORGANIZATION_IDS_PARAM_KEY,
  organizationIdsSearchSchema
} from '@/src/utils/organizationIdsSearchParam'
import { AriaTanstackRouteProvider } from '../components/common/AriaTanstackRouteProvider'
import RootLayout from '../components/layout/RootLayout'
import ServerErrorPage from '../components/ui/ServerErrorPage'
import type { RouterContext } from '../types/router'

export const Route = createRootRouteWithContext<RouterContext>()({
  // Register `organizationIds` as a global, typed search param known to every route,
  // and retain it across navigations so individual pages never redeclare it.
  validateSearch: organizationIdsSearchSchema,
  search: {
    middlewares: [retainSearchParams([ORGANIZATION_IDS_PARAM_KEY])]
  },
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
