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
import ServerErrorPage from '../components/ui/ServerErrorPage.tsx'
import { IMAGE_ASSETS } from '../config/assets.ts'
import { fetchEnvConfig } from '../environment/config.ts'
import { createEnvironment } from '../environment/createEnvironment'
import { RootStore } from '../stores/RootStore'
import ReactQueryDevtoolsWrapper from './ReactQueryDevtools.tsx'
import RouterDevtools from './RouterDevtools'
import { router } from './router'

/**
 * Initializes the application by setting up the environment,
 * registering necessary modules, and creating the root store.
 */
async function initApp(): Promise<RootStore> {
  const config = await fetchEnvConfig()
  const environment = await createEnvironment({ config })

  // Ag-Grid Enterprise setup
  ModuleRegistry.registerModules([AllEnterpriseModule])
  LicenseManager.setLicenseKey(environment.config.VITE_AG_GRID_LICENSE_KEY)

  // Instantiate the root store (and all top-level stores)
  const rootStore = new RootStore(environment)

  // Expose rootStore on window for debugging purposes
  window.__ROOT_STORE = rootStore

  // Log commit hash and branch name in debug mode
  if (environment.config.DEBUG) {
    console.log(
      `LAST_COMMIT_HASH: ${environment.config.LAST_COMMIT_HASH} - BRANCH_NAME: ${environment.config.BRANCH_NAME}`
    )
    console.log('DEBUG ENABLED, CONFIG:', environment.config)
  }

  // Fetch initial feature flags
  await rootStore.stores.rbacStore.fetchFeatureFlags()

  // Register debug tools for QA and debugging on window object
  rootStore.stores.debugStore.exposeQaDebugTools()

  return rootStore
}

/**
 * Renders the main application component into the DOM.
 */
function renderApp(rootStore: RootStore) {
  const rootContainer = document.getElementById('root')

  if (!rootContainer) {
    throw new Error('Root node container not found')
  }

  // Verify translations are loaded before rendering
  // This prevents showing translation keys when i18n fails to initialize
  // or when Chrome's bfcache restores the page without proper rehydration
  const i18nInstance = rootStore.environment.i18n.i18next

  // Check if translations store actually has data
  // i18next.isInitialized can be true even when backend fetch fails
  const translationData =
    i18nInstance.store?.data?.[i18nInstance.language]?.translation
  const hasActualTranslations =
    translationData && Object.keys(translationData).length > 0

  if (!i18nInstance.isInitialized || !hasActualTranslations) {
    console.error(
      '[createApp] ❌ Translations validation FAILED - showing static error page'
    )
    const error = new Error('Translations failed to load')
    renderStaticErrorPage(error)
    return
  }

  return createRoot(rootContainer).render(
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
            <QueryClientProvider client={rootStore.environment.queryClient}>
              <AppWithPreloader>
                <RouterProvider router={router} context={{ rootStore }} />
                <ReactQueryDevtoolsWrapper
                  environment={rootStore.environment}
                />
                <RouterDevtools
                  environment={rootStore.environment}
                  appRouter={router}
                />
              </AppWithPreloader>
            </QueryClientProvider>
          </InitData>
        </ErrorBoundary>
      </ContextStores.Provider>
    </StrictMode>
  )
}

/**
 * Renders a static error page in case of initialization failure.
 */
function renderStaticErrorPage(error: Error) {
  const rootContainer = document.getElementById('root')

  if (!rootContainer) {
    console.error('[createApp] Root node container not found')
    return
  }

  console.error(
    '[createApp] 🔴 Rendering static error page due to initialization error:',
    error
  )

  createRoot(rootContainer).render(
    <StrictMode>
      <div
        data-testid="error-page"
        className="fixed top-0 left-0 z-[9999] w-screen h-screen text-black dark:text-black bg-white dark:bg-white"
      >
        <div className="md:grid md:grid-cols-2 md:gap-4 md:items-center md:justify-center max-w-[55rem] mx-auto h-full">
          <div className="p-[2.5rem] flex flex-col gap-[1.5rem]">
            <h1 className="text-[2rem] leading-[130%] tracking-[-0.036rem]">
              Internal Server Error
            </h1>
            <p className="text-[1.1rem] leading-[150%]">
              Oops! Something went wrong during the loading of the application.
            </p>
            <p>
              Please try refreshing or contact support if the problem persists.
            </p>
            <p>
              <button
                type="button"
                data-testid="button--container"
                className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm transition-colors data-[disabled]:pointer-events-none data-[focus-visible]:outline-none data-[focus-visible]:ring-ring data-[focus-visible]:ring-offset-2 data-[focus-visible]:ring-offset-background focus-visible:outline-none bg-primary text-primary-foreground shadow data-[hovered]:bg-primary-hover data-[hovered]:text-primary-hover-foreground data-[disabled]:bg-primary-disabled data-[disabled]:text-primary-disabled-foreground h-9 px-4 py-2 ailevate-button font-bold gap-2 data-[focus-visible]:ring-2"
                tabIndex={0}
                onClick={() => window.location.reload()}
              >
                <span
                  data-testid="button--label"
                  className="ailevate-button-label overflow-hidden text-ellipsis "
                >
                  Reload Page
                </span>
              </button>
            </p>
          </div>
          <div className="flex items-center justify-center p-8">
            <img
              alt="Sad puppy with a floaty"
              src={IMAGE_ASSETS.SERVER_ERROR}
            />
          </div>
        </div>
      </div>
    </StrictMode>
  )
}

/**
 * Creates and renders the application.
 */
export function createApp() {
  initApp()
    .then(rootStore => {
      return renderApp(rootStore)
    })
    .catch(error => {
      console.error('[createApp] initApp promise rejected:', error)
      renderStaticErrorPage(error)
    })
}
