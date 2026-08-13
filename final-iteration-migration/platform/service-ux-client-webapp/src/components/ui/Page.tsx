import { observer } from 'mobx-react-lite'
import { useEffect } from 'react'
import { useStores } from '@/src/hooks/useStores'
import type { BreadcrumbInput } from '@/src/stores/BreadcrumbStore'

interface PageProps {
  children: React.ReactNode
  breadcrumb?: BreadcrumbInput
}

/**
 * Page wrapper component that manages breadcrumbs without affecting layout.
 * This component doesn't render any markup - it just renders children and manages breadcrumbs.
 *
 * Breadcrumbs are registered when the page mounts and persist until the page unmounts,
 * even if child components (like PageContent) are conditionally rendered.
 *
 * @example
 * ```tsx
 * // Simple path (no params)
 * <Page breadcrumb={{ label: t('routes.truePay.title'), navigation: ROUTES.TRUE_PAY }}>
 *   <PageContent>
 *     <Outlet />
 *   </PageContent>
 * </Page>
 *
 * // With route params
 * <Page breadcrumb={{
 *   label: contractName,
 *   navigation: {
 *     to: ROUTES.TRUE_PAY_CONTRACT_DETAILS,
 *     params: { contractId }
 *   }
 * }}>
 *   {isTab ? (
 *     <PageContent>...</PageContent>
 *   ) : (
 *     <Outlet />
 *   )}
 * </Page>
 * ```
 */
export default observer(({ children, breadcrumb }: PageProps) => {
  const { breadcrumbStore } = useStores()

  useEffect(() => {
    if (!breadcrumb) return

    const href = breadcrumbStore.registerBreadcrumb(breadcrumb)

    return () => {
      breadcrumbStore.unregisterBreadcrumb(href)
    }
  }, [breadcrumb, breadcrumbStore])

  return <>{children}</>
})
