import { QueryErrorResetBoundary } from '@tanstack/react-query'
import { useRouterState, useSearch } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useEffect, useRef } from 'react'
import { ErrorBoundary } from 'react-error-boundary'
import { SkipNavLink, Surface } from '@/service-design-system'
import { AppErrorFallback } from '@/src/components/common/AppErrorFallback'
import { DeleteConfirmationModal } from '@/src/components/common/DeleteConfirmationModal'
import type { RootLayoutWrapperProps } from '@/src/components/layout/types'
import { DesignSystemProvider } from '@/src/components/providers/DesignSystemProvider'
import { ToastProvider } from '@/src/components/providers/ToastProvider'
import DebugUI from '@/src/components/ui/DebugUI'
import { useStores } from '@/src/hooks/useStores'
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
    const { rootStore } = useStores()
    const mainRef = useRef<HTMLElement>(null)
    const { print } = useSearch({
      strict: false
    })
    const isPrintQueryParamEnabled =
      print === true ||
      new URLSearchParams(window.location.search).get('print') === 'true'
    const isPrintRouteByPath = isPrintRoute(router.location.pathname, '')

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
      const reallyIsPrint = isPrintQueryParamEnabled || isPrintRouteByPath
      const isEmailDigestReport = isEmailDigestReportRoute(
        router.location.pathname
      )
      const classTargets = [document.documentElement, document.body]

      classTargets.forEach(target => {
        target.classList.toggle('print-mode', !!reallyIsPrint)
        target.classList.toggle('email-digest-report-mode', isEmailDigestReport)
      })

      return () => {
        classTargets.forEach(target => {
          target.classList.remove('print-mode', 'email-digest-report-mode')
        })
      }
    }, [isPrintQueryParamEnabled, isPrintRouteByPath, router.location.pathname])

    const hasSidebar = !!sidebar
    const hasHeader = !!header

    // Check if the current route should bypass the layout
    const shouldBypassLayout =
      isPrintQueryParamEnabled ||
      isPrintRouteByPath ||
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
                <Surface
                  variant="page"
                  className="root-layout-content flex flex-1 screen:overflow-auto h-screen print:bg-white"
                >
                  {(hasSidebar || hasHeader) && <SkipNavLink />}
                  <div className="root-layout-content flex flex-1 screen:overflow-auto h-screen">
                    {sidebar}
                    {/* min-w-0 lets this column shrink to the viewport instead
                        of its content's min width: without it, wide content
                        (data grids etc.) pushes the whole row past the screen,
                        squeezing the sidebar and overflowing #root. Content
                        that doesn't fit scrolls inside <main> instead. */}
                    <div className="flex flex-col flex-1 h-full min-w-0">
                      {header}
                      {/* container-type:size lets descendants (e.g. the
                          DataGrid min-height clamp) measure the available
                          content-area height via cqh units. Safe here because
                          <main> is always exactly the viewport remainder on
                          screen; print needs natural growth, hence the
                          screen: scoping. */}
                      <main
                        id="main-content"
                        ref={mainRef}
                        className="flex-1 h-full screen:overflow-auto flex flex-col screen:[container-type:size]"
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
                </Surface>
              </>
            )
          }
        </QueryErrorResetBoundary>
      </DesignSystemProvider>
    )
  }
)
