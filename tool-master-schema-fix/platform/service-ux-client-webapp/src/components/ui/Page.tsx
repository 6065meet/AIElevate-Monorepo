import { observer } from 'mobx-react-lite'
import type { ReactNode } from 'react'
import { isValidElement, useEffect, useMemo } from 'react'
import { useStores } from '@/src/hooks/useStores'
import type { BreadcrumbInput } from '@/src/stores/BreadcrumbStore'

interface PageProps {
  children: React.ReactNode
  breadcrumb?: BreadcrumbInput
  breadcrumbs?: BreadcrumbInput[]
}

function stringifyBreadcrumbNavigation(
  navigation: BreadcrumbInput['navigation']
): string {
  if (!navigation) {
    return ''
  }

  if (typeof navigation === 'string') {
    return navigation
  }

  return JSON.stringify(navigation)
}

function stringifyBreadcrumbLabel(label: ReactNode): string {
  if (label === null || label === undefined || typeof label === 'boolean') {
    return ''
  }

  if (
    typeof label === 'string' ||
    typeof label === 'number' ||
    typeof label === 'bigint'
  ) {
    return String(label)
  }

  if (Array.isArray(label)) {
    return label.map(item => stringifyBreadcrumbLabel(item)).join('')
  }

  if (isValidElement<{ children?: ReactNode }>(label)) {
    const childContent = stringifyBreadcrumbLabel(label.props.children)

    if (childContent) {
      return childContent
    }

    return typeof label.type === 'string' ? label.type : 'component'
  }

  return 'node'
}

function getBreadcrumbsDependencyKey(breadcrumbs: BreadcrumbInput[]): string {
  return breadcrumbs
    .map(item => {
      return [
        stringifyBreadcrumbLabel(item.label),
        item.order ?? '',
        item.showLink ?? 'auto',
        stringifyBreadcrumbNavigation(item.navigation)
      ].join('|')
    })
    .join('||')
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
 * <Page breadcrumb={{ label: t('routes.truePay.title'), navigation: '/true-pay' }}>
 *   <PageContent>
 *     <Outlet />
 *   </PageContent>
 * </Page>
 *
 * // With route params
 * <Page breadcrumb={{
 *   label: contractName,
 *   navigation: {
 *     to: '/true-pay/contract-details/$contractId',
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
export default observer(({ children, breadcrumb, breadcrumbs }: PageProps) => {
  const { breadcrumbStore } = useStores()

  const breadcrumbInputs = breadcrumbs ?? (breadcrumb ? [breadcrumb] : [])

  const breadcrumbsDependencyKey = getBreadcrumbsDependencyKey(breadcrumbInputs)

  const stableBreadcrumbInputs = useMemo(() => {
    return breadcrumbInputs
  }, [breadcrumbsDependencyKey])

  useEffect(() => {
    if (stableBreadcrumbInputs.length === 0) return

    const hrefs = stableBreadcrumbInputs.map(item =>
      breadcrumbStore.registerBreadcrumb(item)
    )

    return () => {
      hrefs.forEach(href => {
        breadcrumbStore.unregisterBreadcrumb(href)
      })
    }
  }, [breadcrumbStore, stableBreadcrumbInputs])

  return <>{children}</>
})
