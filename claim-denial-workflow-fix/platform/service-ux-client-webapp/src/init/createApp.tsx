import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from '@tanstack/react-router'
import { ModuleRegistry } from 'ag-grid-community'
import { AllEnterpriseModule, LicenseManager } from 'ag-grid-enterprise'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ErrorBoundary } from 'react-error-boundary'
import ContextStores from '@/src/contexts/ContextStores.ts'
import { InitData } from '@/src/init/InitData.tsx'
import { AppWithPreloader } from '../components/common/AppWithPreloader'
import { LaunchDarklyProvider } from '../components/providers/LaunchDarklyProvider'
import ServerErrorPage from '../components/ui/ServerErrorPage.tsx'
import { fetchEnvConfig } from '../environment/config.ts'
import { createEnvironment } from '../environment/createEnvironment'
import { RootStore } from '../stores/RootStore'
import ReactQueryDevtoolsWrapper from './ReactQueryDevtools.tsx'
import RouterDevtools from './RouterDevtools'
import { router } from './router'

/**
 * Create and render the app.
 */
export async function createApp() {
  const config = await fetchEnvConfig()
  const environment = await createEnvironment({ config })

  ModuleRegistry.registerModules([AllEnterpriseModule])
  LicenseManager.setLicenseKey(environment.config.VITE_AG_GRID_LICENSE_KEY)

  const rootContainer = document.getElementById('root')

  if (!rootContainer) {
    throw new Error('Root node container not found')
  }

  // instantiate the root store (and all top-level stores)
  const rootStore = new RootStore(environment)

  // expose rootStore on window for debugging purposes
  window.__ROOT_STORE = rootStore

  // log commit hash and branch name in debug mode
  if (environment.config.DEBUG) {
    console.log(
      `LAST_COMMIT_HASH: ${environment.config.LAST_COMMIT_HASH} - BRANCH_NAME: ${environment.config.BRANCH_NAME}`
    )
    console.log('DEBUG ENABLED, CONFIG:', environment.config)
  }

  // register debug tools for QA and debugging on window object
  rootStore.stores.debugStore.exposeQaDebugTools()

  createRoot(rootContainer).render(
    <StrictMode>
      <ContextStores.Provider value={rootStore}>
        <ErrorBoundary
          fallbackRender={({ error, resetErrorBoundary }) => (
            <ServerErrorPage
              error={error}
              resetErrorBoundary={resetErrorBoundary}
            />
          )}
        >
          <InitData>
            <LaunchDarklyProvider>
              <QueryClientProvider client={environment.queryClient}>
                <AppWithPreloader>
                  <RouterProvider router={router} />
                  <ReactQueryDevtoolsWrapper environment={environment} />
                  <RouterDevtools
                    environment={environment}
                    appRouter={router}
                  />
                </AppWithPreloader>
              </QueryClientProvider>
            </LaunchDarklyProvider>
          </InitData>
        </ErrorBoundary>
      </ContextStores.Provider>
    </StrictMode>
  )
}
