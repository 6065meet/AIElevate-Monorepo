import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from '@tanstack/react-router'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ErrorBoundary } from 'react-error-boundary'
import { DesignSystemProvider } from '@/src/components/providers/DesignSystemProvider'
import ContextStores from '@/src/contexts/ContextStores.ts'
import { InitData } from '@/src/init/InitData.tsx'
import {
  InitAppStatus,
  initApp,
  redirectToOnboarding
} from '@/src/init/initApp.ts'
import { ProductConfigurationRequiredScreen } from '@/src/init/ProductConfigurationRequiredScreen.tsx'
import { ensureTranslationsReady as ensureI18nReady } from '@/src/libs/i18n/i18nHelpers'
import { AppWithPreloader } from '../components/common/AppWithPreloader'
import ServerErrorPage from '../components/ui/ServerErrorPage.tsx'
import { IMAGE_ASSETS } from '../config/assets.ts'
import type { RootStore } from '../stores/RootStore'
import ReactQueryDevtoolsWrapper from './ReactQueryDevtools.tsx'
import RouterDevtools from './RouterDevtools'
import { router } from './router'

/**
 * Validates translation readiness before rendering i18n-dependent UI.
 */
function ensureAppTranslationsReady(rootStore: RootStore): boolean {
  return ensureI18nReady(rootStore.environment.i18n.i18next, (error: Error) => {
    console.error(
      '[createApp] ❌ Translations validation FAILED - showing static error page'
    )
    renderStaticErrorPage(error)
  })
}

/**
 * Renders the main application component into the DOM.
 */
function renderApp(rootStore: RootStore) {
  const rootContainer = document.getElementById('root')

  if (!rootContainer) {
    throw new Error('Root node container not found')
  }

  if (!ensureAppTranslationsReady(rootStore)) {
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
 * Renders the onboarding-required interstitial before the main app is available.
 */
function renderProductConfigurationRequiredScreen(rootStore: RootStore) {
  const rootContainer = document.getElementById('root')

  if (!rootContainer) {
    console.error('[createApp] Root node container not found')
    return
  }

  if (!ensureAppTranslationsReady(rootStore)) {
    return
  }

  return createRoot(rootContainer).render(
    <StrictMode>
      <ContextStores.Provider value={rootStore}>
        <DesignSystemProvider>
          <ProductConfigurationRequiredScreen
            onStartConfiguration={redirectToOnboarding}
          />
        </DesignSystemProvider>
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
        className="fixed top-0 left-0 z-[9999] w-screen h-screen text-token-base-text bg-token-base-bg"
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
 * Warms the ag-grid bundle once the browser is idle after first render. The
 * grid code lives outside the boot chunks (see src/lib/agGridSetup.ts), so
 * without this the first grid route pays its download serially; prefetching
 * off the critical path makes that navigation instant without re-inflating
 * boot.
 */
function prefetchGridBundleWhenIdle() {
  const schedule =
    'requestIdleCallback' in window
      ? window.requestIdleCallback.bind(window)
      : (callback: () => void) => window.setTimeout(callback, 2000)

  schedule(() => {
    import('@/src/lib/agGridSetup')
      .then(module => module.ensureAgGridRegistered())
      .catch(() => {
        // Prefetch is best-effort; the grid components register on mount.
      })
  })
}

/**
 * Creates and renders the application.
 */
export function createApp() {
  initApp()
    .then(result => {
      if (result.status === InitAppStatus.PRODUCT_CONFIGURATION_REQUIRED) {
        return renderProductConfigurationRequiredScreen(result.rootStore)
      }

      prefetchGridBundleWhenIdle()
      return renderApp(result.rootStore)
    })
    .catch((error: unknown) => {
      console.error('[createApp] initApp promise rejected:', error)

      const resolvedError =
        error instanceof Error
          ? error
          : new Error('Unknown application initialization error')

      renderStaticErrorPage(resolvedError)
    })
}
