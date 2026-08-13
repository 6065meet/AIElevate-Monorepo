import { QueryErrorResetBoundary } from '@tanstack/react-query'
import { useRouterState, useSearch } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useEffect, useRef } from 'react'
import { ErrorBoundary } from 'react-error-boundary'
import { AppErrorFallback } from '@/src/components/common/AppErrorFallback'
import { DeleteConfirmationModal } from '@/src/components/common/DeleteConfirmationModal'
import type { RootLayoutWrapperProps } from '@/src/components/layout/types'
import { DesignSystemProvider } from '@/src/components/providers/DesignSystemProvider'
import { ToastProvider } from '@/src/components/providers/ToastProvider'
import DebugUI from '@/src/components/ui/DebugUI'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { isEmailDigestReportRoute } from '@/src/libs/helpers/isEmailDigestReportRoute'
import { isPrintRoute } from '@/src/libs/helpers/isPrintRoute'
import ThemeHead from '@/src/theme/default/ThemeHead'

export const RootLayoutWrapper = observer(
  ({
    children,
    forceRouteId,
    forceTokens,
    header,
    sidebar
  }: RootLayoutWrapperProps) => {
    const router = useRouterState()
    const { t } = useTypedI18n()
    const { rootStore } = useStores()
    const mainRef = useRef<HTMLElement>(null)
    const { print } = useSearch({
      strict: false
    })

    // Scroll to top when route changes
    useEffect(() => {
      if (mainRef.current) {
        mainRef.current.scrollTo(0, 0)
      }
    }, [router.location.pathname])

    // Close delete confirmation modal on navigation
    useEffect(() => {
      const deleteConfirmationStore = rootStore.stores.deleteConfirmationStore
      if (deleteConfirmationStore.isOpen) {
        deleteConfirmationStore.close()
      }
    }, [router.location.pathname, rootStore.stores.deleteConfirmationStore])

    useEffect(() => {
      const reallyIsPrint = print || isPrintRoute(router.location.pathname)
      document.body.classList.toggle('print-mode', !!reallyIsPrint)
      document.body.classList.toggle(
        'email-digest-report-mode',
        isEmailDigestReportRoute(router.location.pathname)
      )
    }, [print, router.location.pathname])

    const hasSidebar = !!sidebar
    const hasHeader = !!header

    // Check if the current route should bypass the layout
    const shouldBypassLayout =
      print === true ||
      isPrintRoute(router.location.pathname) ||
      isEmailDigestReportRoute(router.location.pathname)

    return (
      <DesignSystemProvider>
        <QueryErrorResetBoundary>
          {({ reset }) =>
            shouldBypassLayout ? (
              <ErrorBoundary
                onReset={reset}
                FallbackComponent={AppErrorFallback}
              >
                {children}
              </ErrorBoundary>
            ) : (
              <>
                <ThemeHead
                  forceRouteId={forceRouteId}
                  forceTokens={forceTokens}
                />
                <ToastProvider />
                <div className="root-layout-content flex flex-1 screen:overflow-auto h-screen bg-[#F5F5F5] dark:bg-[#2E2E2E] print:bg-white">
                  {(hasSidebar || hasHeader) && (
                    <a
                      href="#main-content"
                      className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:top-4 focus:left-4 focus:p-4 focus:bg-white focus:dark:bg-neutral-800 focus:rounded focus:shadow-lg"
                    >
                      {t('common.skipToContent')}
                    </a>
                  )}
                  <div className="root-layout-content flex flex-1 screen:overflow-auto h-screen">
                    {sidebar}
                    <div className="flex flex-col flex-1 h-full">
                      {header}
                      <main
                        id="main-content"
                        ref={mainRef}
                        className="flex-1 h-full screen:overflow-auto flex flex-col"
                      >
                        <ErrorBoundary
                          onReset={reset}
                          FallbackComponent={AppErrorFallback}
                        >
                          {children}
                          <DebugUI />
                        </ErrorBoundary>
                      </main>
                    </div>
                  </div>
                  <DeleteConfirmationModal
                    store={rootStore.stores.deleteConfirmationStore}
                  />
                </div>
              </>
            )
          }
        </QueryErrorResetBoundary>
      </DesignSystemProvider>
    )
  }
)
